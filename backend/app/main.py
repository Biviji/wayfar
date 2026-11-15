from collections.abc import Awaitable, Callable

from fastapi import FastAPI, Request, Response

from app.core.config import get_settings
from app.core.errors import install_error_handlers, problem_response
from app.modules.auth.router import router as auth_router
from app.modules.bookings.router import router as bookings_router
from app.modules.documents.router import router as documents_router
from app.modules.itinerary.router import router as itinerary_router
from app.modules.journal.router import router as journal_router
from app.modules.mail.router import router as dev_mail_router
from app.modules.people.router import router as people_router
from app.modules.places.router import router as places_router
from app.modules.profile.router import router as profile_router
from app.modules.recap.router import router as recap_router
from app.modules.saved.router import router as saved_router
from app.modules.trips.router import router as trips_router
from app.modules.visa.router import router as visa_router

MAX_BODY_BYTES = 1_000_000


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="Wayfar API", version="0.1.0")
    install_error_handlers(app)

    @app.middleware("http")
    async def limit_body_size(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        # Every real request is small (the longest field is 1,000 characters): refuse huge
        # bodies before reading them. The proxy in front of the app limits streamed ones too.
        size = request.headers.get("content-length")
        if size and (not size.isdigit() or int(size) > MAX_BODY_BYTES):
            return problem_response(413, "too_large", "This request is too large.")
        return await call_next(request)

    @app.middleware("http")
    async def no_shared_cache(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        # Answers depend on who is logged in: never let a browser or proxy cache serve one
        # account's data to another.
        response = await call_next(request)
        response.headers.setdefault("Cache-Control", "private, no-store")
        response.headers.setdefault("Vary", "Cookie")
        return response

    app.include_router(auth_router)
    app.include_router(profile_router)
    app.include_router(people_router)
    app.include_router(trips_router)
    app.include_router(itinerary_router)
    app.include_router(bookings_router)
    app.include_router(documents_router)
    app.include_router(journal_router)
    app.include_router(recap_router)
    app.include_router(saved_router)
    app.include_router(places_router)
    app.include_router(visa_router)
    if settings.env == "dev":
        # development inbox: emails are stored instead of sent
        app.include_router(dev_mail_router)

    @app.get("/health", tags=["meta"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return app


app = create_app()
