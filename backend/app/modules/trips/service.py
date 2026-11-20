"""Trips: create, list, edit, delete; plus what other travellers may see of them."""

from datetime import UTC, date, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import ApiError, field_error
from app.core.storage import LocalStorage, trip_folders
from app.modules.profile import service as profile
from app.modules.trips.models import Trip
from app.modules.trips.schemas import (
    TripIn,
    TripOut,
    TripState,
    TripUpdateIn,
    TripVisaOut,
    check_dates,
)
from app.modules.visa import service as visa

NOT_FOUND = "We couldn't find this trip. It may have been deleted."


def state(trip: Trip, today: date | None = None) -> TripState:
    today = today or date.today()
    if trip.start_date is None or trip.end_date is None or not trip.planning_done:
        return "draft"
    if trip.end_date < today:
        return "past"
    if trip.start_date <= today:
        return "ongoing"
    return "upcoming"


def days(trip: Trip) -> int | None:
    if trip.start_date is None or trip.end_date is None:
        return None
    return (trip.end_date - trip.start_date).days + 1


def _visa(db: Session, trip: Trip) -> TripVisaOut | None:
    travel = profile.get(db, trip.owner_id)
    if travel is None or not travel.citizenships:
        return None
    passport = travel.citizenships[0]
    rule = visa.get_rule(db, passport, trip.destination)
    return TripVisaOut(
        passport=passport,
        status=rule.status if rule else None,
        max_stay_days=rule.max_stay_days if rule else None,
        verified=bool(rule and rule.verified),
        source_name=rule.source_name if rule else None,
        source_url=rule.source_url if rule else None,
        last_checked=rule.last_checked if rule else None,
        fit=visa.trip_fit(rule, days(trip)),
    )


def to_out(db: Session, trip: Trip, viewer_id: str) -> TripOut:
    mine = trip.owner_id == viewer_id
    return TripOut(
        id=trip.id,
        title=trip.title,
        destination=trip.destination,
        destination_name=visa.countries().get(trip.destination, trip.destination),
        start_date=trip.start_date,
        end_date=trip.end_date,
        days=days(trip),
        state=state(trip),
        planning_done=trip.planning_done,
        notes=trip.notes if mine else None,
        visibility=trip.visibility,
        created_at=trip.created_at,
        updated_at=trip.updated_at,
        is_mine=mine,
        visa=_visa(db, trip) if mine else None,
        published_at=trip.published_at,
        cover_url=cover_url(trip),
    )


def cover_url(trip: Trip) -> str | None:
    """The cover's address, versioned by the stored file's random name (never a stale cache)."""
    if not trip.cover_key:
        return None
    version = trip.cover_key.rsplit("/", 1)[-1].split(".")[0][:12]
    return f"/trips/{trip.id}/cover?v={version}"


def set_cover(
    db: Session, storage: LocalStorage, owner_id: str, trip_id: str, image: bytes
) -> Trip:
    """Keeps the new cover (already checked and resized) and removes the old one."""
    trip = get_own(db, owner_id, trip_id)
    old = trip.cover_key
    trip.cover_key = storage.save(f"{trip_folders(owner_id, trip_id)[0]}/cover", image, "jpg")
    db.commit()
    if old:
        storage.delete(old)
    return trip


def remove_cover(db: Session, storage: LocalStorage, owner_id: str, trip_id: str) -> Trip:
    trip = get_own(db, owner_id, trip_id)
    old = trip.cover_key
    trip.cover_key = None
    db.commit()
    if old:
        storage.delete(old)
    return trip


def mine(db: Session, owner_id: str) -> list[Trip]:
    """Upcoming and ongoing soonest first, then drafts (newest first), then past (latest first)."""
    trips = list(db.scalars(select(Trip).where(Trip.owner_id == owner_id)))
    by_state: dict[str, list[Trip]] = {"ongoing": [], "upcoming": [], "draft": [], "past": []}
    for t in trips:
        by_state[state(t)].append(t)
    active = sorted(
        by_state["ongoing"] + by_state["upcoming"], key=lambda t: t.start_date or date.max
    )
    drafts = sorted(by_state["draft"], key=lambda t: t.created_at, reverse=True)
    past = sorted(by_state["past"], key=lambda t: t.end_date or date.min, reverse=True)
    return active + drafts + past


def get_own(db: Session, owner_id: str, trip_id: str) -> Trip:
    trip = db.get(Trip, trip_id)
    if trip is None or trip.owner_id != owner_id:
        # someone else's trip looks exactly like a missing one
        raise ApiError(404, "trip_not_found", NOT_FOUND)
    return trip


def create(db: Session, owner_id: str, data: TripIn) -> Trip:
    trip = Trip(owner_id=owner_id, **data.model_dump())
    db.add(trip)
    db.commit()
    return trip


def update(db: Session, owner_id: str, trip_id: str, data: TripUpdateIn) -> Trip:
    trip = get_own(db, owner_id, trip_id)
    sent = data.model_fields_set
    for field in ("title", "destination", "visibility", "planning_done"):
        if field in sent and getattr(data, field) is not None:
            setattr(trip, field, getattr(data, field))
    if "notes" in sent:
        trip.notes = data.notes
    if "start_date" in sent or "end_date" in sent:
        start = data.start_date if "start_date" in sent else trip.start_date
        end = data.end_date if "end_date" in sent else trip.end_date
        try:
            check_dates(start, end)
        except ValueError as error:
            raise field_error(422, "invalid_dates", "end_date", str(error)) from error
        trip.start_date, trip.end_date = start, end
    db.commit()
    return trip


def delete(db: Session, owner_id: str, trip_id: str, storage: LocalStorage) -> None:
    """The trip, everything in it (ON DELETE CASCADE) and its uploaded files."""
    db.delete(get_own(db, owner_id, trip_id))
    db.commit()
    for where in trip_folders(owner_id, trip_id):
        storage.delete_folder(where)


# ---------------- for other modules ----------------


def set_published(db: Session, owner_id: str, trip_id: str, published: bool) -> Trip:
    """Publishes the trip's journal as its recap, or takes it back."""
    trip = get_own(db, owner_id, trip_id)
    if published and trip.published_at is None:
        trip.published_at = datetime.now(UTC)
    elif not published:
        trip.published_at = None
    db.commit()
    return trip


def visible(db: Session, owner_id: str, *, is_owner: bool, is_follower: bool) -> list[Trip]:
    """Trips of `owner_id` a viewer may see on their profile. Never drafts, not even to the
    owner: a profile shows trips, not plans in progress (those stay under My Trips)."""
    allowed = {"public"} | ({"followers"} if is_follower or is_owner else set())
    return [
        t
        for t in mine(db, owner_id)
        if state(t) != "draft" and (is_owner or t.visibility in allowed)
    ]


def hidden_count(db: Session, owner_id: str, *, is_follower: bool) -> int:
    """How many dated trips a viewer can't see ('4 more trips for followers')."""
    if is_follower:
        return 0
    return sum(1 for t in mine(db, owner_id) if t.visibility == "followers" and state(t) != "draft")


def stats(db: Session, owner_id: str, *, is_owner: bool) -> tuple[int, int]:
    """(trips, countries) — dated trips count; countries are those of finished trips.

    Private trips count only for their owner: others must not learn they exist. Trips for
    followers do count, as the profile already says how many of those there are."""
    trips = [
        t
        for t in mine(db, owner_id)
        if state(t) != "draft" and (is_owner or t.visibility != "private")
    ]
    countries = {t.destination for t in trips if state(t) == "past"}
    return len(trips), len(countries)
