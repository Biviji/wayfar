"""Bookings: flights, stays, tickets and places for a trip. Only the trip's owner sees them."""

from datetime import date, datetime, time, timedelta
from typing import TYPE_CHECKING

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import ApiError, field_error
from app.modules.bookings.models import Booking
from app.modules.bookings.schemas import BookingOut, FlightIn, PlaceIn, StayIn, TicketIn
from app.modules.itinerary import service as itinerary
from app.modules.itinerary.schemas import ItemIn
from app.modules.trips import service as trips

if TYPE_CHECKING:
    from app.modules.trips.models import Trip

NOT_FOUND = "We couldn't find this booking. It may have been deleted."
MAX_PER_TRIP = 100
# flights and stays may start the day before the trip (a night flight, an airport hotel)
# and end the day after it
MARGIN = timedelta(days=1)

AnyIn = FlightIn | StayIn | TicketIn | PlaceIn
KIND: dict[type, str] = {FlightIn: "flight", StayIn: "stay", TicketIn: "ticket", PlaceIn: "place"}


def to_out(b: Booking) -> BookingOut:
    return BookingOut.model_validate(b, from_attributes=True)


def _sort_key(b: Booking) -> tuple[date, time, datetime]:
    # scheduled things by date and time, unscheduled places last, then oldest first
    return (b.start_date or date.max, b.start_time or time.min, b.created_at)


def for_trip(db: Session, owner_id: str, trip_id: str) -> list[Booking]:
    trips.get_shared(db, owner_id, trip_id)
    rows = list(db.scalars(select(Booking).where(Booking.trip_id == trip_id)))
    return sorted(rows, key=_sort_key)


def _get(db: Session, owner_id: str, trip_id: str, booking_id: str) -> Booking:
    trips.get_shared(db, owner_id, trip_id, "edit")
    b = db.get(Booking, booking_id)
    if b is None or b.trip_id != trip_id:
        raise ApiError(404, "booking_not_found", NOT_FOUND)
    return b


def _dated(trip: "Trip") -> tuple[date, date]:
    if trip.start_date is None or trip.end_date is None:
        raise field_error(
            422,
            "trip_has_no_dates",
            "start_date",
            "Add travel dates to the trip before adding bookings",
        )
    return trip.start_date, trip.end_date


def _check_dates(trip: "Trip", data: AnyIn) -> None:
    if isinstance(data, PlaceIn):
        return
    first, last = _dated(trip)
    if isinstance(data, TicketIn):
        if not first <= data.start_date <= last:
            raise field_error(
                422, "outside_trip", "start_date", "Choose a day within the trip dates"
            )
        return
    if not first - MARGIN <= data.start_date <= last + MARGIN:
        raise field_error(
            422, "outside_trip", "start_date", "Choose a day close to your trip dates"
        )
    if isinstance(data, StayIn) and data.end_date > last + MARGIN:
        raise field_error(
            422, "outside_trip", "end_date", "Choose a check-out close to your trip dates"
        )


def _fill(b: Booking, data: AnyIn) -> None:
    """Copies the kind's fields onto the booking and clears the ones it doesn't use."""
    for column in (
        "subtype",
        "start_date",
        "start_time",
        "end_date",
        "end_time",
        "from_place",
        "to_place",
        "address",
        "lat",
        "lng",
        "place_id",
        "reference",
        "quantity",
        "notes",
    ):
        setattr(b, column, getattr(data, column, None))
    b.title = data.title
    if isinstance(data, FlightIn) and data.end_time is not None:
        # an arrival earlier in the day than the departure lands the next day
        next_day = data.start_time is not None and data.end_time < data.start_time
        b.end_date = data.start_date + timedelta(days=1 if next_day else 0)


def create(db: Session, owner_id: str, trip_id: str, data: AnyIn) -> Booking:
    trip = trips.get_shared(db, owner_id, trip_id, "edit")
    _check_dates(trip, data)
    count = db.scalar(select(func.count()).select_from(Booking).where(Booking.trip_id == trip_id))
    if (count or 0) >= MAX_PER_TRIP:
        raise ApiError(422, "trip_full", f"A trip can hold up to {MAX_PER_TRIP} bookings")
    b = Booking(trip_id=trip_id, kind=KIND[type(data)])
    _fill(b, data)
    db.add(b)
    db.commit()
    if isinstance(data, TicketIn) and data.add_to_plan:
        itinerary.create(
            db,
            owner_id,
            trip_id,
            ItemIn(
                day=data.start_date,
                start_time=data.start_time,
                title=data.title,
                category="transport" if data.subtype == "transport_pass" else "sightseeing",
                place=data.address,
                lat=data.lat,
                lng=data.lng,
                place_id=data.place_id,
            ),
        )
    return b


def update(db: Session, owner_id: str, trip_id: str, booking_id: str, data: AnyIn) -> Booking:
    b = _get(db, owner_id, trip_id, booking_id)
    if b.kind != KIND[type(data)]:
        raise ApiError(404, "booking_not_found", NOT_FOUND)
    trip = trips.get_shared(db, owner_id, trip_id, "edit")
    _check_dates(trip, data)
    _fill(b, data)
    db.commit()
    return b


def delete(db: Session, owner_id: str, trip_id: str, booking_id: str) -> None:
    db.delete(_get(db, owner_id, trip_id, booking_id))
    db.commit()
