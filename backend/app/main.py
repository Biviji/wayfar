from fastapi import FastAPI

from app.core.config import get_settings
from app.core.errors import install_error_handlers
from app.modules.auth.router import router as auth_router
from app.modules.mail.router import router as dev_mail_router
from app.modules.profile.router import router as profile_router
from app.modules.visa.router import router as visa_router


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="Wayfar API", version="0.1.0")
    install_error_handlers(app)
    app.include_router(auth_router)
    app.include_router(profile_router)
    app.include_router(visa_router)
    if settings.env == "dev":
        # development inbox: emails are stored instead of sent
        app.include_router(dev_mail_router)

    @app.get("/health", tags=["meta"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return app


app = create_app()
