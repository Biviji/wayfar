"""Flights, stays, tickets and places (board Organize). Messages are shown to people as-is."""

import re
from datetime import date, time
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    Field,
    ValidationInfo,
    field_validator,
)

from app.core.geo import Lat, Lng, Located, PlaceId
from app.core.types import UtcDatetime

Kind = Literal["flight", "stay", "ticket", "place"]
TicketType = Literal["attraction", "tour", "event", "transport_pass", "other"]

FLIGHT_RE = re.compile(r"^[A-Z0-9]{2,3} ?\d{1,4}[A-Z]?$")


def _strip(v: object) -> object:
    return re.sub(r"\s+", " ", v.strip()) if isinstance(v, str) else v


def _blank_to_none(v: object) -> object:
    v = _strip(v)
    return v or None if isinstance(v, str) else v


def _required(message: str, limit: int):  # type: ignore[no-untyped-def]
    def check(v: str) -> str:
        if not v:
            raise ValueError(message)
        if len(v) > limit:
            raise ValueError(f"Use {limit} characters or fewer")
        return v

    return check


def _max(limit: int):  # type: ignore[no-untyped-def]
    def check(v: str | None) -> str | None:
        if v is not None and len(v) > limit:
            raise ValueError(f"Use {limit} characters or fewer")
        return v

    return check


def _flight_number(v: str) -> str:
    v = v.upper()
    if not FLIGHT_RE.match(v):
        raise ValueError("Enter the flight number, e.g. MH 88")
    return v


FlightNumber = Annotated[str, BeforeValidator(_strip), AfterValidator(_flight_number)]
Airport = Annotated[str | None, BeforeValidator(_blank_to_none), AfterValidator(_max(80))]
Address = Annotated[str | None, BeforeValidator(_blank_to_none), AfterValidator(_max(200))]
Reference = Annotated[str | None, BeforeValidator(_blank_to_none), AfterValidator(_max(60))]
Notes = Annotated[str | None, BeforeValidator(_blank_to_none), AfterValidator(_max(500))]


class FlightIn(BaseModel):
    title: FlightNumber
    start_date: date
    start_time: time | None = None  # departs
    end_time: time | None = None  # arrives (the next day when earlier than the departure)
    from_place: Airport = None
    to_place: Airport = None
    reference: Reference = None


class StayIn(Located):
    title: Annotated[
        str,
        BeforeValidator(_strip),
        AfterValidator(_required("Enter the hotel or property name", 120)),
    ]
    address: Address = None
    start_date: date  # check-in
    start_time: time | None = None
    end_date: date  # check-out
    end_time: time | None = None
    quantity: Annotated[int | None, Field(ge=1, le=20)] = None  # guests
    reference: Reference = None

    @field_validator("end_date")
    @classmethod
    def _nights(cls, end: date, info: ValidationInfo) -> date:
        start = info.data.get("start_date")
        if start and end <= start:
            raise ValueError("Check-out must be after check-in")
        return end


class TicketIn(Located):
    title: Annotated[
        str, BeforeValidator(_strip), AfterValidator(_required("Enter what the ticket is for", 120))
    ]
    subtype: TicketType = "attraction"
    start_date: date
    start_time: time | None = None
    quantity: Annotated[int | None, Field(ge=1, le=50)] = None  # tickets
    address: Address = None  # location
    reference: Reference = None
    # also put it on that day of the itinerary (not stored on the booking)
    add_to_plan: bool = False


class PlaceIn(Located):
    title: Annotated[
        str, BeforeValidator(_strip), AfterValidator(_required("Enter the place's name", 120))
    ]
    address: Address = None
    notes: Notes = None


class BookingOut(BaseModel):
    id: str
    trip_id: str
    kind: Kind
    title: str
    subtype: TicketType | None
    start_date: date | None
    start_time: time | None
    end_date: date | None
    end_time: time | None
    from_place: str | None
    to_place: str | None
    address: str | None
    lat: Lat | None
    lng: Lng | None
    place_id: PlaceId | None
    reference: str | None
    quantity: int | None
    notes: str | None
    created_at: UtcDatetime
    updated_at: UtcDatetime
