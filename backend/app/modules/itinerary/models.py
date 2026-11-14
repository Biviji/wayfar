from datetime import date, datetime, time

from sqlalchemy import Boolean, Date, Float, ForeignKey, Integer, String, Text, Time
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, IdMixin, utcnow


class ItineraryItem(Base, IdMixin):
    """One thing planned on one day of a trip: a visit, a meal, a transfer, a check-in."""

    __tablename__ = "itinerary_items"

    trip_id: Mapped[str] = mapped_column(ForeignKey("trips.id", ondelete="CASCADE"), index=True)
    day: Mapped[date] = mapped_column(Date)
    # no start time: "any time that day", listed after the timed items
    start_time: Mapped[time | None] = mapped_column(Time, default=None)
    end_time: Mapped[time | None] = mapped_column(Time, default=None)
    title: Mapped[str] = mapped_column(String(120))
    # sightseeing | food | transport | shopping | stay | other
    category: Mapped[str] = mapped_column(String(20), default="sightseeing")
    place: Mapped[str | None] = mapped_column(String(200), default=None)
    notes: Mapped[str | None] = mapped_column(Text, default=None)
    # set when the place was picked from the place search or the map (see app/core/geo.py)
    lat: Mapped[float | None] = mapped_column(Float, default=None)
    lng: Mapped[float | None] = mapped_column(Float, default=None)
    place_id: Mapped[str | None] = mapped_column(String(100), default=None)
    on_map: Mapped[bool] = mapped_column(Boolean, default=True)
    # its place in the day when times don't decide it (same time, or no time), set by a
    # reorder; null: after the reordered ones, oldest first
    sort_order: Mapped[int | None] = mapped_column(Integer, default=None)
    created_at: Mapped[datetime] = mapped_column(default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(default=utcnow, onupdate=utcnow)
