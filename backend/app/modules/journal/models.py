from datetime import date, datetime

from sqlalchemy import JSON, Date, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, IdMixin, utcnow


class JournalDay(Base, IdMixin):
    """What the traveller wrote about one day of a trip."""

    __tablename__ = "journal_days"
    __table_args__ = (UniqueConstraint("trip_id", "day"),)

    trip_id: Mapped[str] = mapped_column(ForeignKey("trips.id", ondelete="CASCADE"), index=True)
    day: Mapped[date] = mapped_column(Date)
    title: Mapped[str | None] = mapped_column(String(120), default=None)
    note: Mapped[str] = mapped_column(Text, default="")
    # place names, in the order they were added
    places: Mapped[list[str]] = mapped_column(JSON, default=list)
    updated_at: Mapped[datetime] = mapped_column(default=utcnow, onupdate=utcnow)


class JournalPhoto(Base, IdMixin):
    """A photo added to a day of the journal."""

    __tablename__ = "journal_photos"

    trip_id: Mapped[str] = mapped_column(ForeignKey("trips.id", ondelete="CASCADE"), index=True)
    day: Mapped[date] = mapped_column(Date)
    file_type: Mapped[str] = mapped_column(String(10))  # jpg | png | webp
    storage_key: Mapped[str] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(default=utcnow)
