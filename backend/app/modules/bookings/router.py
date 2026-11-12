from fastapi import APIRouter, status

from app.core.db import DbSession
from app.modules.auth.router import CurrentUser
from app.modules.bookings import service
from app.modules.bookings.schemas import BookingOut, FlightIn, PlaceIn, StayIn, TicketIn

router = APIRouter(prefix="/trips/{trip_id}/bookings", tags=["bookings"])


@router.get("", response_model=list[BookingOut])
def list_bookings(trip_id: str, user: CurrentUser, db: DbSession) -> list[BookingOut]:
    """Everything organised for the trip: by date and time, unscheduled places last."""
    return [service.to_out(b) for b in service.for_trip(db, user.id, trip_id)]


# One create/update pair per kind, so each gets its own fields, checks and error messages.


@router.post("/flights", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
def add_flight(trip_id: str, data: FlightIn, user: CurrentUser, db: DbSession) -> BookingOut:
    return service.to_out(service.create(db, user.id, trip_id, data))


@router.put("/flights/{booking_id}", response_model=BookingOut)
def edit_flight(
    trip_id: str, booking_id: str, data: FlightIn, user: CurrentUser, db: DbSession
) -> BookingOut:
    return service.to_out(service.update(db, user.id, trip_id, booking_id, data))


@router.post("/stays", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
def add_stay(trip_id: str, data: StayIn, user: CurrentUser, db: DbSession) -> BookingOut:
    return service.to_out(service.create(db, user.id, trip_id, data))


@router.put("/stays/{booking_id}", response_model=BookingOut)
def edit_stay(
    trip_id: str, booking_id: str, data: StayIn, user: CurrentUser, db: DbSession
) -> BookingOut:
    return service.to_out(service.update(db, user.id, trip_id, booking_id, data))


@router.post("/tickets", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
def add_ticket(trip_id: str, data: TicketIn, user: CurrentUser, db: DbSession) -> BookingOut:
    return service.to_out(service.create(db, user.id, trip_id, data))


@router.put("/tickets/{booking_id}", response_model=BookingOut)
def edit_ticket(
    trip_id: str, booking_id: str, data: TicketIn, user: CurrentUser, db: DbSession
) -> BookingOut:
    return service.to_out(service.update(db, user.id, trip_id, booking_id, data))


@router.post("/places", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
def add_place(trip_id: str, data: PlaceIn, user: CurrentUser, db: DbSession) -> BookingOut:
    return service.to_out(service.create(db, user.id, trip_id, data))


@router.put("/places/{booking_id}", response_model=BookingOut)
def edit_place(
    trip_id: str, booking_id: str, data: PlaceIn, user: CurrentUser, db: DbSession
) -> BookingOut:
    return service.to_out(service.update(db, user.id, trip_id, booking_id, data))


@router.delete("/{booking_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_booking(trip_id: str, booking_id: str, user: CurrentUser, db: DbSession) -> None:
    service.delete(db, user.id, trip_id, booking_id)
