from datetime import datetime

from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, IdMixin, utcnow


class OutboxMessage(Base, IdMixin):
    """Every email Wayfar sends, queued with the change that caused it and delivered by the
    worker (app/worker.py) once that change is saved. In development, without SMTP, read
    them from the API at /dev/mail (also how the browser tests get their codes)."""

    __tablename__ = "mail_outbox"

    to: Mapped[str] = mapped_column(String(320), index=True)
    subject: Mapped[str] = mapped_column(String(200))
    # emptied once the email is delivered: codes and reset links aren't kept
    body: Mapped[str] = mapped_column(Text)
    html: Mapped[str | None] = mapped_column(Text, default=None)  # the designed version, likewise
    created_at: Mapped[datetime] = mapped_column(default=utcnow)
    sent_at: Mapped[datetime | None] = mapped_column(default=None, index=True)
    attempts: Mapped[int] = mapped_column(default=0)
    next_try_at: Mapped[datetime | None] = mapped_column(default=None)
    # the provider's last answer when delivery failed (for the logs and support)
    last_error: Mapped[str | None] = mapped_column(String(300), default=None)
