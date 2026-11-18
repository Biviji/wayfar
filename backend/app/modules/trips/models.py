from datetime import date, datetime

from sqlalchemy import Boolean, Date, ForeignKey, String, Text, true
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, IdMixin, utcnow


class Trip(Base, IdMixin):
    """A trip to one destination country. A draft until it has dates and planning is done."""

    __tablename__ = "trips"

    owner_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(80))
    destination: Mapped[str] = mapped_column(String(2))  # ISO-2 country code
    start_date: Mapped[date | None] = mapped_column(Date, default=None)
    end_date: Mapped[date | None] = mapped_column(Date, default=None)
    notes: Mapped[str | None] = mapped_column(Text, default=None)
    # False while the trip is still in the create → organize → plan steps (it stays a draft)
    planning_done: Mapped[bool] = mapped_column(Boolean, default=True, server_default=true())
    # the traveller's own cover photo (stored file); None: the destination's default photo
    cover_key: Mapped[str | None] = mapped_column(String(200), default=None)
    # private: only the owner · followers: people who follow the owner · public: everyone
    visibility: Mapped[str] = mapped_column(String(10), default="private")
    # when the journal was published as the trip's public recap (null: only the owner sees it)
    published_at: Mapped[datetime | None] = mapped_column(default=None)
    created_at: Mapped[datetime] = mapped_column(default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(default=utcnow, onupdate=utcnow)
