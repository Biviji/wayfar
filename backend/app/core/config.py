from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    """App settings, read from environment variables (and backend/.env)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    env: Literal["dev", "test", "prod"] = "dev"
    # Postgres everywhere, like production: `docker compose up -d` at the repo root starts it.
    # A sqlite:/// URL still works for a quick look without Docker (migrations run in batch mode).
    database_url: str = "postgresql+psycopg://wayfar:wayfar@127.0.0.1:5432/wayfar"
    frontend_url: str = "http://localhost:3100"
    # Sign in with Google (Google Auth Platform → Clients); without both it's off
    google_client_id: str | None = None
    google_client_secret: str | None = None
    # where Google sends the browser back: this backend's /auth/google/callback (in production
    # the site's https address, e.g. https://wayfar.app/api/auth/google/callback)
    google_redirect_uri: str = "http://localhost:8000/auth/google/callback"

    session_cookie: str = "wayfar_session"
    # "Keep me logged in" → long session; otherwise the session ends after a working day.
    session_days_remember: int = 30
    session_hours_default: int = 12
    secure_cookies: bool = False

    verify_code_minutes: int = 10
    verify_resend_seconds: int = 30
    verify_max_attempts: int = 5
    reset_token_minutes: int = 30
    reset_resend_seconds: int = 45
    login_max_failures: int = 10
    login_lock_minutes: int = 15

    visa_data_file: Path = REPO_ROOT / "data" / "wayfar-visa.json"
    visa_sqlite_file: Path = REPO_ROOT / "data" / "wayfar-visa.sqlite"

    # place search and addresses of map points (MapTiler); without a key, search is off
    maptiler_key: str | None = None
    places_per_minute: int = 60  # searches one traveller can make in a minute
    # our own places (Foursquare's open data, see scripts/import_places.py) and the Hugging Face
    # token the import downloads it with
    places_db_file: Path = REPO_ROOT / "data" / "places.sqlite"
    # uploaded trip documents and journal photos (see app/core/storage.py)
    upload_dir: Path = REPO_ROOT / "backend" / "uploads"
    # where uploaded files are kept: "local" (UPLOAD_DIR, development) or "s3" (a private bucket
    # of an S3-compatible store: MinIO, Cloudflare R2, AWS S3; production)
    storage_backend: Literal["local", "s3"] = "local"
    s3_bucket: str | None = None
    s3_endpoint_url: str | None = None  # e.g. http://minio:9000; empty for AWS itself
    s3_region: str = "us-east-1"  # R2 uses "auto"
    s3_access_key: str | None = None
    s3_secret_key: str | None = None
    # AES-256 key for files at rest (base64, 32 bytes): required in production; on a dev machine
    # a key is made once and kept in UPLOAD_DIR/.key
    upload_key: str | None = None
    # previous upload keys (base64, comma-separated), read only: set while changing UPLOAD_KEY,
    # until scripts/rotate_upload_key.py has re-encrypted every file (deploy/README.md)
    upload_keys_old: str | None = None
    # ClamAV (clamd) that scans every upload: required in production (uploads fail closed)
    clamav_host: str | None = None
    clamav_port: int = 3310
    hf_token: str | None = None
    # sending email (app/worker.py): any SMTP provider, e.g. Resend: smtp.resend.com, port 465,
    # security ssl, username "resend", password the API key. Without a host, emails stay in the
    # outbox (in development the API lists them at /dev/mail); production needs one.
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_security: Literal["starttls", "ssl", "none"] = "starttls"
    smtp_username: str | None = None
    smtp_password: str | None = None
    mail_from: str = "Wayfar <hello@localhost>"
    mail_reply_to: str | None = None

    # per-address limits on sign-up, log-in and email-sending routes (app/core/rate_limit.py):
    # on in production; off elsewhere, so tests and e2e can make many accounts from one machine
    rate_limits: bool | None = None

    # error reports (app/core/monitoring.py): off without a DSN; the release is the image's commit
    sentry_dsn: str | None = None
    app_release: str | None = None

    # a free-hosting live demo (deploy/DEMO.md): no virus scanner and no email. Sign-ups are
    # confirmed straight away, invites answer with their link for the owner to pass on, uploads
    # aren't scanned (the site says not to add real documents), and the demo accounts
    # (scripts/seed_demo.py) are made afresh on every start.
    demo_mode: bool = False

    @field_validator("database_url")
    @classmethod
    def _psycopg(cls, url: str) -> str:
        """Hosted Postgres hands out postgres:// or postgresql:// URLs; use the psycopg driver."""
        for prefix in ("postgres://", "postgresql://"):
            if url.startswith(prefix):
                return "postgresql+psycopg://" + url.removeprefix(prefix)
        return url

    @property
    def sends_email(self) -> bool:
        """False only in a demo without an email provider: then nothing is queued."""
        return not (self.demo_mode and not self.smtp_host)

    @property
    def cookies_secure(self) -> bool:
        """Cookies only over HTTPS: always in production, whatever SECURE_COOKIES says."""
        return self.secure_cookies or self.env == "prod"


@lru_cache
def get_settings() -> Settings:
    return Settings()
