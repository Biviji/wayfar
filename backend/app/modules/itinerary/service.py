"""Itinerary: the things planned on each day of a trip. Only the trip's owner sees them for now."""

from datetime import date, time

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import ApiError, field_error
from app.modules.itinerary.models import ItineraryItem
from app.modules.itinerary.schemas import ItemIn, ItemOut, ItemUpdateIn, check_times
from app.modules.trips import service as trips

NOT_FOUND = "We couldn't find this plan item. It may have been deleted."
MAX_ITEMS_PER_DAY = 50


def to_out(item: ItineraryItem) -> ItemOut:
    return ItemOut.model_validate(item, from_attributes=True)


def _sort_key(item: ItineraryItem) -> tuple[date, bool, time, object]:
    # by day, timed items first (by start), untimed ones after, oldest first
    return (item.day, item.start_time is None, item.start_time or time.min, item.created_at)


def _check_day(db: Session, owner_id: str, trip_id: str, day: date) -> None:
    trip = trips.get_own(db, owner_id, trip_id)
    if trip.start_date is None or trip.end_date is None:
        raise field_error(
            422, "trip_has_no_dates", "day", "Add travel dates to the trip before planning days"
        )
    if not trip.start_date <= day <= trip.end_date:
        raise field_error(422, "day_outside_trip", "day", "Choose a day within the trip dates")


def _check_room(db: Session, trip_id: str, day: date) -> None:
    count = len(
        db.scalars(
            select(ItineraryItem.id).where(
                ItineraryItem.trip_id == trip_id, ItineraryItem.day == day
            )
        ).all()
    )
    if count >= MAX_ITEMS_PER_DAY:
        raise field_error(422, "day_full", "day", f"A day can hold up to {MAX_ITEMS_PER_DAY} plans")


def for_trip(db: Session, owner_id: str, trip_id: str) -> list[ItineraryItem]:
    """All items of a trip in plan order. Items outside changed trip dates are kept."""
    trips.get_own(db, owner_id, trip_id)
    items = list(db.scalars(select(ItineraryItem).where(ItineraryItem.trip_id == trip_id)))
    return sorted(items, key=_sort_key)


def _get(db: Session, owner_id: str, trip_id: str, item_id: str) -> ItineraryItem:
    trips.get_own(db, owner_id, trip_id)
    item = db.get(ItineraryItem, item_id)
    if item is None or item.trip_id != trip_id:
        raise ApiError(404, "item_not_found", NOT_FOUND)
    return item


def create(db: Session, owner_id: str, trip_id: str, data: ItemIn) -> ItineraryItem:
    _check_day(db, owner_id, trip_id, data.day)
    _check_room(db, trip_id, data.day)
    item = ItineraryItem(trip_id=trip_id, **data.model_dump())
    db.add(item)
    db.commit()
    return item


def update(
    db: Session, owner_id: str, trip_id: str, item_id: str, data: ItemUpdateIn
) -> ItineraryItem:
    item = _get(db, owner_id, trip_id, item_id)
    sent = data.model_fields_set
    if "day" in sent and data.day is not None and data.day != item.day:
        _check_day(db, owner_id, trip_id, data.day)
        _check_room(db, trip_id, data.day)
        item.day = data.day
    for field in ("title", "category", "on_map"):
        if field in sent and getattr(data, field) is not None:
            setattr(item, field, getattr(data, field))
    for field in ("place", "notes"):
        if field in sent:
            setattr(item, field, getattr(data, field))
    if sent & {"place", "lat", "lng", "place_id"}:
        # the pin belongs to the place: a new place without one has no pin
        item.lat, item.lng, item.place_id = data.lat, data.lng, data.place_id
    if "start_time" in sent or "end_time" in sent:
        start = data.start_time if "start_time" in sent else item.start_time
        end = data.end_time if "end_time" in sent else item.end_time
        try:
            check_times(start, end)
        except ValueError as error:
            raise field_error(422, "invalid_times", "end_time", str(error)) from error
        item.start_time, item.end_time = start, end
    db.commit()
    return item


def delete(db: Session, owner_id: str, trip_id: str, item_id: str) -> None:
    db.delete(_get(db, owner_id, trip_id, item_id))
    db.commit()
