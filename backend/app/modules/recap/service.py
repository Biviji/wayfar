"""A trip's recap for other travellers: the route from its plan, and its journal once published.

Who may see a trip is the people module's call (public, followers-only, private). The plan's
places show as the route; the journal (notes, photos, day places) only once the owner
publishes it — the owner always sees it, as a preview. Stays and transfers are left out: where
someone slept isn't for everyone.
"""

import math
from datetime import UTC, date, datetime

from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.core.storage import Storage
from app.modules.auth.models import User
from app.modules.bookings import service as bookings
from app.modules.bookings.schemas import PlaceIn
from app.modules.itinerary import service as itinerary
from app.modules.journal import service as journal
from app.modules.people import service as people
from app.modules.people.schemas import PersonOut
from app.modules.recap.models import TripComment, TripLike
from app.modules.recap.schemas import (
    ActivityOut,
    CommentIn,
    CommentOut,
    CommentsPage,
    LikesOut,
    RecapDayOut,
    RecapOut,
    RecapStats,
    StopOut,
)
from app.modules.trips import service as trips
from app.modules.trips.models import Trip
from app.modules.trips.schemas import TripIn

# not part of a public route: where they slept, how they got around
PRIVATE_KINDS = {"stay", "transport"}
COMMENTS_PAGE = 20
COPY_LIMIT = 50


def _km(a: tuple[float, float], b: tuple[float, float]) -> float:
    """Great-circle distance in km."""
    (lat1, lng1), (lat2, lng2) = a, b
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lng2 - lng1)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))


def _day_number(trip: Trip, day: date) -> int:
    return (day - trip.start_date).days + 1 if trip.start_date else 1


def _note(name: str, place: str | None) -> str | None:
    """The first part of the place's address that isn't just its name ("Asakusa")."""
    for part in (p.strip() for p in (place or "").split(",")):
        if part and part.lower() != name.lower():
            return part
    return None


def _photo_url(username: str, trip_id: str, photo_id: str) -> str:
    return f"/people/{username}/trips/{trip_id}/photos/{photo_id}"


def likes_out(db: Session, viewer: User, trip_id: str) -> LikesOut:
    count = db.scalar(select(func.count()).select_from(TripLike).where(TripLike.trip_id == trip_id))
    mine = db.get(TripLike, (trip_id, viewer.id)) is not None
    recent = list(
        db.scalars(
            select(TripLike.user_id)
            .where(TripLike.trip_id == trip_id, TripLike.user_id != viewer.id)
            .order_by(TripLike.created_at.desc())
            .limit(2)
        )
    )
    cards = people.people_out(db, viewer, recent)
    return LikesOut(
        count=count or 0, liked_by_me=mine, names=[cards[i].name for i in recent if i in cards]
    )


def recap(db: Session, viewer: User, username: str, trip_id: str) -> RecapOut:
    trip, owner = people.seen_trip(db, viewer, username, trip_id)
    is_owner = trip.owner_id == viewer.id
    shared = trip.published_at is not None or is_owner

    # the journal, if shared
    days: list[RecapDayOut] = []
    photos: list[str] = []
    day_places: dict[date, set[str]] = {}
    first_photo: dict[date, str] = {}
    if shared:
        for entry, day, shots in journal.days_of(db, trip.id):
            urls = [_photo_url(owner.username, trip.id, p.id) for p in shots]
            note = entry.note if entry else ""
            places = list(entry.places) if entry else []
            if not (note or places or urls):
                continue
            days.append(
                RecapDayOut(
                    day=day,
                    number=_day_number(trip, day),
                    title=entry.title if entry else None,
                    note=note,
                    places=places,
                    photos=urls,
                )
            )
            photos += urls
            day_places[day] = {p.lower() for p in places}
            if urls:
                first_photo[day] = urls[0]

    # the route: the plan's places with a pin, numbered by their first visit
    stops: list[StopOut] = []
    index: dict[str, int] = {}
    route: list[int] = []
    for item in itinerary.items_of(db, trip.id):
        if item.category in PRIVATE_KINDS or item.lat is None or item.lng is None:
            continue
        key = item.place_id or f"{item.lat:.3f},{item.lng:.3f}"
        number = _day_number(trip, item.day)
        if key not in index:
            index[key] = len(stops)
            # a photo from the journal day that names this place
            mentioned = item.title.lower() in day_places.get(item.day, set())
            stops.append(
                StopOut(
                    order=len(stops) + 1,
                    name=item.title,
                    note=_note(item.title, item.place),
                    lat=item.lat,
                    lng=item.lng,
                    days=[],
                    photo_url=first_photo.get(item.day) if mentioned else None,
                )
            )
        stop = stops[index[key]]
        if number not in stop.days:
            stop.days.append(number)
        if not route or route[-1] != index[key]:
            route.append(index[key])

    distance = sum(
        _km((stops[a].lat, stops[a].lng), (stops[b].lat, stops[b].lng))
        for a, b in zip(route, route[1:], strict=False)
    )
    names = {s.name.lower() for s in stops} | {p for ps in day_places.values() for p in ps}
    comments = db.scalar(
        select(func.count()).select_from(TripComment).where(TripComment.trip_id == trip.id)
    )
    return RecapOut(
        trip=trips.to_out(db, trip, viewer.id),
        owner=people.people_out(db, viewer, [trip.owner_id])[trip.owner_id],
        published=trip.published_at is not None,
        stats=RecapStats(
            places=len(names),
            stops=len(stops),
            distance_km=round(distance),
            days=trips.days(trip),
            photos=len(photos),
        ),
        stops=stops,
        route=route,
        days=days,
        photos=photos,
        likes=likes_out(db, viewer, trip.id),
        comments=comments or 0,
    )


def photo_file(
    db: Session, storage: Storage, viewer: User, username: str, trip_id: str, photo_id: str
) -> tuple[bytes | None, str]:
    """A journal photo, for viewers who may see the trip once its journal is shared."""
    trip, _ = people.seen_trip(db, viewer, username, trip_id)
    if trip.published_at is None and trip.owner_id != viewer.id:
        raise ApiError(404, "photo_not_found", "This photo doesn't exist any more.")
    return journal.any_photo_file(db, storage, trip.id, photo_id)


# ---------------- reactions ----------------


def like(db: Session, viewer: User, trip_id: str, liked: bool) -> LikesOut:
    trip, _ = people.trip_by_id(db, viewer, trip_id)
    if trip.owner_id == viewer.id:
        raise ApiError(409, "own_trip", "You can't like your own trip.")
    existing = db.get(TripLike, (trip_id, viewer.id))
    if liked and existing is None:
        db.add(TripLike(trip_id=trip_id, user_id=viewer.id))
        try:
            db.commit()
        except IntegrityError:  # liked twice at once
            db.rollback()
    elif not liked and existing is not None:
        db.delete(existing)
        db.commit()
    return likes_out(db, viewer, trip_id)


def _comment_out(c: TripComment, author: PersonOut, viewer: User, owner_id: str) -> CommentOut:
    return CommentOut(
        id=c.id,
        author=author,
        text=c.text,
        created_at=c.created_at,
        can_delete=viewer.id in (c.author_id, owner_id),
    )


def comments(
    db: Session, viewer: User, trip_id: str, offset: int = 0, limit: int = COMMENTS_PAGE
) -> CommentsPage:
    """Oldest first, so a conversation reads top to bottom."""
    trip, _ = people.trip_by_id(db, viewer, trip_id)
    where = TripComment.trip_id == trip_id
    total = db.scalar(select(func.count()).select_from(TripComment).where(where)) or 0
    rows = list(
        db.scalars(
            select(TripComment)
            .where(where)
            .order_by(TripComment.created_at, TripComment.id)
            .offset(offset)
            .limit(limit)
        )
    )
    cards = people.people_out(db, viewer, [c.author_id for c in rows])
    items = [
        _comment_out(c, cards[c.author_id], viewer, trip.owner_id)
        for c in rows
        if c.author_id in cards
    ]
    end = offset + len(rows)
    return CommentsPage(items=items, total=total, next_offset=end if end < total else None)


def add_comment(db: Session, viewer: User, trip_id: str, data: CommentIn) -> CommentOut:
    trip, _ = people.trip_by_id(db, viewer, trip_id)
    comment = TripComment(trip_id=trip_id, author_id=viewer.id, text=data.text)
    db.add(comment)
    db.commit()
    card = people.people_out(db, viewer, [viewer.id])[viewer.id]
    return _comment_out(comment, card, viewer, trip.owner_id)


def delete_comment(db: Session, viewer: User, trip_id: str, comment_id: str) -> None:
    trip, _ = people.trip_by_id(db, viewer, trip_id)
    comment = db.get(TripComment, comment_id)
    if comment is None or comment.trip_id != trip_id:
        raise ApiError(404, "comment_not_found", "This comment was already deleted.")
    if viewer.id not in (comment.author_id, trip.owner_id):
        raise ApiError(403, "not_yours", "You can only delete your own comments.")
    db.execute(delete(TripComment).where(TripComment.id == comment_id))
    db.commit()


# ---------------- copy ----------------


def copy(db: Session, viewer: User, trip_id: str) -> Trip:
    """A new draft of yours to the same country, with the trip's stops saved as places to see.
    Dates are yours to choose, so the plan's days aren't copied."""
    trip, _ = people.trip_by_id(db, viewer, trip_id)
    if not trip.allow_copy and trip.owner_id != viewer.id:
        raise ApiError(403, "copy_off", "The owner of this trip doesn't let others copy it.")
    title = trip.title if len(trip.title) <= 74 else trip.title[:74]
    new = trips.create(
        db, viewer.id, TripIn(title=f"{title} (copy)"[:80], destination=trip.destination)
    )
    seen: set[str] = set()
    for item in itinerary.items_of(db, trip.id):
        if item.category in PRIVATE_KINDS or len(seen) >= COPY_LIMIT:
            continue
        key = (item.place_id or item.title).lower()
        if key in seen:
            continue
        seen.add(key)
        has_pin = item.lat is not None and item.lng is not None
        bookings.create(
            db,
            viewer.id,
            new.id,
            PlaceIn(
                title=item.title,
                address=item.place,
                lat=item.lat if has_pin else None,
                lng=item.lng if has_pin else None,
                place_id=item.place_id if has_pin else None,
            ),
        )
    return new


# ---------------- the home feed ----------------

FEED_LIMIT = 40


def _aware(at: datetime) -> datetime:
    return at if at.tzinfo else at.replace(tzinfo=UTC)


def feed(db: Session, viewer: User, limit: int = FEED_LIMIT) -> list[ActivityOut]:
    """What the people you follow shared, newest first: their published journal days (each
    day's photos, note and places) and the trips they share; and your own published journal.

    Only trips the viewer may see (public, or for followers) count, and a journal only once
    its owner has published it, as on the recap.
    """
    followed = people.following_ids(db, viewer.id)
    cards = people.people_out(db, viewer, [*followed, viewer.id])
    found: list[ActivityOut] = []
    comments: dict[str, int] = {}
    likes: dict[str, LikesOut] = {}

    def reactions(trip_id: str) -> tuple[LikesOut, int]:
        if trip_id not in likes:
            likes[trip_id] = likes_out(db, viewer, trip_id)
            comments[trip_id] = (
                db.scalar(
                    select(func.count())
                    .select_from(TripComment)
                    .where(TripComment.trip_id == trip_id)
                )
                or 0
            )
        return likes[trip_id], comments[trip_id]

    for owner_id in [*followed, viewer.id]:
        owner = cards.get(owner_id)
        if owner is None:
            continue
        mine = owner_id == viewer.id
        # your own too, as your followers see them (not your private trips)
        shown = trips.visible(db, owner_id, is_owner=False, is_follower=True)
        for trip in shown:
            out = trips.to_out(db, trip, viewer.id)
            if not mine:
                liked, said = reactions(trip.id)
                found.append(
                    ActivityOut(
                        id=f"trip:{trip.id}",
                        kind="trip",
                        at=_aware(trip.created_at),
                        owner=owner,
                        trip=out,
                        likes=liked,
                        comments=said,
                    )
                )
            if trip.published_at is None:
                continue
            for entry, day, shots in journal.days_of(db, trip.id):
                note = entry.note if entry else ""
                places = list(entry.places) if entry else []
                if not (note or places or shots):
                    continue
                times = [p.created_at for p in shots] + ([entry.updated_at] if entry else [])
                liked, said = reactions(trip.id)
                found.append(
                    ActivityOut(
                        id=f"journal:{trip.id}:{day.isoformat()}",
                        kind="journal",
                        at=_aware(max(times)),
                        owner=owner,
                        trip=out,
                        day=day,
                        day_number=_day_number(trip, day),
                        title=entry.title if entry else None,
                        note=note,
                        places=places,
                        photos=[_photo_url(owner.username, trip.id, p.id) for p in shots],
                        likes=liked,
                        comments=said,
                    )
                )
    found.sort(key=lambda a: a.at, reverse=True)
    return found[:limit]


# ---------------- for the account module ----------------


def remove_all(db: Session, trip_id: str) -> None:
    """Likes and comments of a recap that is taken down (its owner deleted their account and
    the trip went to a companion). Not committed."""
    db.execute(delete(TripLike).where(TripLike.trip_id == trip_id))
    db.execute(delete(TripComment).where(TripComment.trip_id == trip_id))


def comments_by(db: Session, user_id: str) -> list[TripComment]:
    """Everything this traveller wrote under recaps, oldest first (their data export)."""
    stmt = select(TripComment).where(TripComment.author_id == user_id)
    return list(db.scalars(stmt.order_by(TripComment.created_at)))
