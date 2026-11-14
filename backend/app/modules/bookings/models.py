from datetime import date, datetime, time

from sqlalchemy import Date, Float, ForeignKey, Integer, String, Text, Time
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, IdMixin, utcnow


class Booking(Base, IdMixin):
    """Something organised for a trip (board Organize): a flight, a stay, a ticket or a place.

    One table for all four kinds; each kind uses the columns that fit it (see schemas.py):
    flight  title = flight number, start = departure, end = arrival, from/to = airports
    stay    title = property, start = check-in, end = check-out, address, quantity = guests
    ticket  title = name, start = date and time, address = location, quantity = tickets
    place   title = name, address, notes (not scheduled)
    """

    __tablename__ = "bookings"

    trip_id: Mapped[str] = mapped_column(ForeignKey("trips.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(10))
    title: Mapped[str] = mapped_column(String(120))
    subtype: Mapped[str | None] = mapped_column(String(20), default=None)
    start_date: Mapped[date | None] = mapped_column(Date, default=None)
    start_time: Mapped[time | None] = mapped_column(Time, default=None)
    end_date: Mapped[date | None] = mapped_column(Date, default=None)
    end_time: Mapped[time | None] = mapped_column(Time, default=None)
    from_place: Mapped[str | None] = mapped_column(String(80), default=None)
    to_place: Mapped[str | None] = mapped_column(String(80), default=None)
    address: Mapped[str | None] = mapped_column(String(200), default=None)
    # set when the place was picked from the place search or the map (see app/core/geo.py)
    lat: Mapped[float | None] = mapped_column(Float, default=None)
    lng: Mapped[float | None] = mapped_column(Float, default=None)
    place_id: Mapped[str | None] = mapped_column(String(100), default=None)
    reference: Mapped[str | None] = mapped_column(String(60), default=None)
    quantity: Mapped[int | None] = mapped_column(Integer, default=None)
    notes: Mapped[str | None] = mapped_column(Text, default=None)
    created_at: Mapped[datetime] = mapped_column(default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(default=utcnow, onupdate=utcnow)
