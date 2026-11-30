from collections.abc import Awaitable, Callable
from urllib.parse import urlsplit

from fastapi import FastAPI, Request, Response
from sqlalchemy import text
from starlette.types import Scope

from app.core.body_limit import BodyLimit
from app.core.config import get_settings
from app.core.db import DbSession
from app.core.errors import install_error_handlers, problem_response
from app.core.monitoring import init_monitoring
from app.core.uploads import MAX_BYTES
from app.modules.account.router import router as account_router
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
from app.modules.trips.router import invites_router
from app.modules.trips.router import router as trips_router
from app.modules.visa.router import router as visa_router

MAX_BODY_BYTES = 1_000_000
# file uploads (documents, journal photos): the file's own limit plus room for the form around it
MAX_UPLOAD_BODY_BYTES = MAX_BYTES + 256 * 1024


def _is_upload(scope: Scope) -> bool:
    path: str = scope["path"]
    if scope["method"] == "PUT" and path == "/people/me/avatar":
        return True
    return scope["method"] == "POST" and (path.endswith("/documents") or path.endswith("/photos"))


UNSAFE = {"POST", "PUT", "PATCH", "DELETE"}


def _origin(url: str) -> str:
    parts = urlsplit(url)
    return f"{parts.scheme}://{parts.netloc}"


def create_app() -> FastAPI:
    settings = get_settings()
    init_monitoring(settings)
    # the API's own docs (/docs, /openapi.json) are for development: production doesn't
    # publish a map of every route (the frontend types come from scripts/export_openapi.py)
    docs = settings.env != "prod"
    app = FastAPI(
        title="Wayfar API",
        version="0.1.0",
        docs_url="/docs" if docs else None,
        redoc_url="/redoc" if docs else None,
        openapi_url="/openapi.json" if docs else None,
    )
    install_error_handlers(app)

    @app.middleware("http")
    async def same_site_only(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        # Requests that change something (uploads included) must come from Wayfar itself: the
        # session cookie is SameSite=Lax already; this also refuses them by Origin / Fetch
        # Metadata, so another site can't make a logged-in browser act (CSRF).
        if request.method in UNSAFE:
            site = request.headers.get("sec-fetch-site")
            origin = request.headers.get("origin")
            allowed = {_origin(settings.frontend_url), _origin(str(request.base_url))}
            if site == "cross-site" or (origin is not None and origin not in allowed):
                return problem_response(403, "cross_site", "This request came from another site.")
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
    app.include_router(account_router)
    app.include_router(profile_router)
    app.include_router(people_router)
    app.include_router(trips_router)
    app.include_router(invites_router)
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
        """The process answers (the container's health check)."""
        return {"status": "ok"}

    @app.get("/health/ready", tags=["meta"], responses={503: {"description": "Not ready"}})
    def ready(db: DbSession) -> Response:
        """The API can serve: it reaches the database. For uptime checks from outside
        (https://<domain>/api/health/ready goes through Caddy and the website as well)."""
        try:
            db.execute(text("SELECT 1"))
        except Exception:
            return problem_response(503, "not_ready", "The database can't be reached.")
        return Response('{"status":"ok"}', media_type="application/json")

    # outermost: request bodies are capped while they arrive (uploads up to their limit)
    app.add_middleware(
        BodyLimit,
        small=MAX_BODY_BYTES,
        large=MAX_UPLOAD_BODY_BYTES,
        allows_large=_is_upload,
    )
    if settings.env == "prod" and not settings.upload_key:
        raise RuntimeError("Production needs UPLOAD_KEY (see .env.example)")
    if settings.env == "prod" and not (settings.clamav_host or settings.demo_mode):
        # uploads hold passports: production never runs without a virus scanner (a demo, whose
        # visitors are told not to add real documents, may)
        raise RuntimeError("Production needs CLAMAV_HOST (see .env.example)")
    if settings.env == "prod" and settings.storage_backend != "s3" and not settings.demo_mode:
        # a server's own disk is lost on redeploy and isn't backed up with the bucket
        raise RuntimeError(
            "Production keeps uploads in S3: set STORAGE_BACKEND=s3 (see .env.example)"
        )
    return app


app = create_app()
