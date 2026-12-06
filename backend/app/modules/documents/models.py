from datetime import datetime

from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, IdMixin, utcnow


class TripDocument(Base, IdMixin):
    """A file kept with a trip: a passport scan, a boarding pass, a booking confirmation."""

    __tablename__ = "trip_documents"

    trip_id: Mapped[str] = mapped_column(ForeignKey("trips.id", ondelete="CASCADE"), index=True)
    # identity | flights | stays | tickets | other
    category: Mapped[str] = mapped_column(String(20), default="other")
    file_type: Mapped[str] = mapped_column(String(10))  # pdf | jpg | png, from the bytes
    title: Mapped[str] = mapped_column(String(120))
    subtitle: Mapped[str | None] = mapped_column(String(200), default=None)
    filename: Mapped[str] = mapped_column(String(200))
    size: Mapped[int] = mapped_column(Integer)
    storage_key: Mapped[str] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(default=utcnow)
    # when the owner was told the trip's documents will be deleted after the trip
    reminded_at: Mapped[datetime | None] = mapped_column(default=None)
