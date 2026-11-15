from datetime import date, datetime

from sqlalchemy import Date, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, IdMixin, utcnow


class Trip(Base, IdMixin):
    """A trip to one destination country. Without dates it's a draft."""

    __tablename__ = "trips"

    owner_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(80))
    destination: Mapped[str] = mapped_column(String(2))  # ISO-2 country code
    start_date: Mapped[date | None] = mapped_column(Date, default=None)
    end_date: Mapped[date | None] = mapped_column(Date, default=None)
    notes: Mapped[str | None] = mapped_column(Text, default=None)
    # private: only the owner · followers: people who follow the owner · public: everyone
    visibility: Mapped[str] = mapped_column(String(10), default="private")
    # when the journal was published as the trip's public recap (null: only the owner sees it)
    published_at: Mapped[datetime | None] = mapped_column(default=None)
    created_at: Mapped[datetime] = mapped_column(default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(default=utcnow, onupdate=utcnow)
