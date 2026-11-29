"""Public profiles and follows. Names come from the auth module through its service."""

import secrets
import unicodedata
from datetime import date, datetime
from typing import Literal

from sqlalchemy import and_, delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.db import utcnow
from app.core.errors import ApiError, field_error
from app.core.storage import Storage, user_folder
from app.modules.auth import service as auth
from app.modules.auth.models import User
from app.modules.people.models import Follow, PublicProfile
from app.modules.people.schemas import (
    RESERVED,
    USERNAME_RE,
    CountryVisitOut,
    FeedItemOut,
    MutualsOut,
    PeoplePage,
    PersonOut,
    ProfileCountriesOut,
    ProfileOut,
    ProfileStats,
    ProfileTripsOut,
    ProfileUpdateIn,
    Relation,
)
from app.modules.trips import service as trips
from app.modules.trips.models import Trip
from app.modules.trips.schemas import TripOut
from app.modules.visa import service as visa

PAGE_SIZE = 20

# ---------------- profiles ----------------


def _slug(name: str) -> str:
    """'Viktoria Ivanova' → 'viktoria.ivanova'. Names in other scripts give ''."""
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    parts = ["".join(ch for ch in w.lower() if ch.isalnum()) for w in ascii_name.split()]
    slug = ".".join(p for p in parts if p)[:24].strip(".")
    return slug if len(slug) >= 3 and USERNAME_RE.match(slug) else ""


def _taken(db: Session, username: str) -> bool:
    return username in RESERVED or (
        db.scalar(select(PublicProfile.user_id).where(PublicProfile.username == username))
        is not None
    )


def _new_username(db: Session, name: str) -> str:
    # never derived from the email address: that would reveal it
    base = _slug(name) or "traveller"
    if not _taken(db, base):
        return base
    while True:
        candidate = f"{base[:24]}{secrets.randbelow(9000) + 1000}"
        if not _taken(db, candidate):
            return candidate


def ensure(db: Session, user: User) -> PublicProfile:
    """Every account gets a public profile with a username the first time it's needed."""
    profile = db.get(PublicProfile, user.id)
    if profile is None:
        profile = PublicProfile(user_id=user.id, username=_new_username(db, user.name))
        db.add(profile)
        db.commit()
    return profile


def by_username(db: Session, username: str) -> PublicProfile:
    profile = db.scalar(
        select(PublicProfile).where(PublicProfile.username == username.strip().lower())
    )
    if profile is None:
        raise ApiError(404, "profile_not_found", "We couldn't find this traveller.")
    return profile


def update(db: Session, user: User, data: ProfileUpdateIn) -> PublicProfile:
    profile = ensure(db, user)
    sent = data.model_fields_set
    if "username" in sent and data.username and data.username != profile.username:
        if _taken(db, data.username):
            raise field_error(409, "username_taken", "username", "This username is taken")
        profile.username = data.username
    if "bio" in sent:
        profile.bio = data.bio
    if "location" in sent:
        profile.location = data.location
    if "name" in sent and data.name:
        auth.rename(db, user, data.name)
    db.add(profile)
    try:
        db.commit()
    except IntegrityError as error:  # two people grabbed the same username at once
        db.rollback()
        raise field_error(409, "username_taken", "username", "This username is taken") from error
    return profile


# ---------------- follows ----------------


def _count(db: Session, *where: object) -> int:
    return db.scalar(select(func.count()).select_from(Follow).where(*where)) or 0  # type: ignore[arg-type]


def _relations(db: Session, viewer_id: str, ids: list[str]) -> dict[str, Relation]:
    if not ids:
        return {}
    following = set(
        db.scalars(
            select(Follow.followee_id).where(
                Follow.follower_id == viewer_id, Follow.followee_id.in_(ids)
            )
        )
    )
    followers = set(
        db.scalars(
            select(Follow.follower_id).where(
                Follow.followee_id == viewer_id, Follow.follower_id.in_(ids)
            )
        )
    )
    return {
        i: Relation(is_me=i == viewer_id, following=i in following, follows_you=i in followers)
        for i in ids
    }


def _mutuals(db: Session, viewer_id: str, target_id: str) -> MutualsOut:
    """People the viewer follows who also follow the target."""
    if viewer_id == target_id:
        return MutualsOut(names=[], avatars=[], others=0)
    viewer_follows = select(Follow.followee_id).where(Follow.follower_id == viewer_id)
    ids = list(
        db.scalars(
            select(Follow.follower_id)
            .where(Follow.followee_id == target_id, Follow.follower_id.in_(viewer_follows))
            .order_by(Follow.created_at.desc())
        )
    )
    users = auth.users_by_id(db, ids[:2])
    profiles = {
        p.user_id: p
        for p in db.scalars(select(PublicProfile).where(PublicProfile.user_id.in_(ids[:2])))
    }
    # only people with a profile: each name links to it
    shown = [i for i in ids[:2] if i in users and i in profiles]
    return MutualsOut(
        names=[users[i].name for i in shown],
        usernames=[profiles[i].username for i in shown],
        avatars=[avatar_url(profiles[i]) for i in shown],
        others=max(0, len(ids) - 2),
    )


def profile_out(db: Session, viewer: User, profile: PublicProfile) -> ProfileOut:
    owner = auth.users_by_id(db, [profile.user_id])[profile.user_id]
    trip_count, _ = trips.stats(db, profile.user_id, is_owner=profile.user_id == viewer.id)
    # the countries this viewer can see, so the number matches the Countries tab
    is_owner, is_follower = _can_see(db, viewer, profile.user_id)
    shown = trips.visible(db, profile.user_id, is_owner=is_owner, is_follower=is_follower)
    country_count = len({t.destination for t in shown if trips.state(t) == "past"})
    return ProfileOut(
        username=profile.username,
        name=owner.name,
        bio=profile.bio,
        location=profile.location,
        avatar_url=avatar_url(profile),
        joined=owner.created_at,
        stats=ProfileStats(
            countries=country_count,
            trips=trip_count,
            followers=_count(db, Follow.followee_id == profile.user_id),
            following=_count(db, Follow.follower_id == profile.user_id),
        ),
        relation=_relations(db, viewer.id, [profile.user_id])[profile.user_id],
        mutuals=_mutuals(db, viewer.id, profile.user_id),
    )


def follow(db: Session, viewer: User, username: str) -> PublicProfile:
    ensure(db, viewer)  # so the viewer shows up in the other person's followers with a handle
    target = by_username(db, username)
    if target.user_id == viewer.id:
        raise ApiError(400, "cannot_follow_self", "You can't follow yourself.")
    exists = db.get(Follow, (viewer.id, target.user_id))
    if exists is None:
        db.add(Follow(follower_id=viewer.id, followee_id=target.user_id))
        try:
            db.commit()
        except IntegrityError:  # a double click: already following
            db.rollback()
    return target


def unfollow(db: Session, viewer: User, username: str) -> PublicProfile:
    target = by_username(db, username)
    db.execute(
        delete(Follow).where(
            and_(Follow.follower_id == viewer.id, Follow.followee_id == target.user_id)
        )
    )
    db.commit()
    return target


def remove_follower(db: Session, viewer: User, username: str) -> None:
    """Take someone off your followers. They aren't told."""
    follower = by_username(db, username)
    db.execute(
        delete(Follow).where(
            and_(Follow.follower_id == follower.user_id, Follow.followee_id == viewer.id)
        )
    )
    db.commit()


def people(
    db: Session,
    viewer: User,
    username: str,
    kind: Literal["followers", "following"],
    q: str | None,
    offset: int,
    limit: int = PAGE_SIZE,
) -> PeoplePage:
    """Followers or following of `username`, newest first, optionally filtered by name/handle."""
    owner = by_username(db, username)
    if kind == "followers":
        stmt = select(Follow.follower_id, Follow.created_at).where(
            Follow.followee_id == owner.user_id
        )
    else:
        stmt = select(Follow.followee_id, Follow.created_at).where(
            Follow.follower_id == owner.user_id
        )
    pairs = [(r[0], r[1]) for r in db.execute(stmt.order_by(Follow.created_at.desc()))]
    ids = [i for i, _ in pairs]
    since = dict(pairs)

    profiles = {
        p.user_id: p
        for p in db.scalars(select(PublicProfile).where(PublicProfile.user_id.in_(ids)))
    }
    users = auth.users_by_id(db, ids)
    rows = [i for i in ids if i in profiles and i in users]
    if q and (needle := q.strip().lower().removeprefix("@")):
        rows = [
            i for i in rows if needle in profiles[i].username or needle in users[i].name.lower()
        ]

    page = rows[offset : offset + limit]
    relations = _relations(db, viewer.id, page)
    items = [
        PersonOut(
            username=profiles[i].username,
            name=users[i].name,
            location=profiles[i].location,
            avatar_url=avatar_url(profiles[i]),
            relation=relations[i],
            since=since[i],
        )
        for i in page
    ]
    end = offset + len(page)
    return PeoplePage(items=items, total=len(rows), next_offset=end if end < len(rows) else None)


def _can_see(db: Session, viewer: User, owner_id: str) -> tuple[bool, bool]:
    is_owner = owner_id == viewer.id
    return is_owner, is_owner or db.get(Follow, (viewer.id, owner_id)) is not None


def profile_trip(db: Session, viewer: User, username: str, trip_id: str) -> TripOut:
    """One trip from someone's profile, if this viewer may see it (else it looks missing)."""
    owner = by_username(db, username)
    is_owner, is_follower = _can_see(db, viewer, owner.user_id)
    shown = trips.visible(db, owner.user_id, is_owner=is_owner, is_follower=is_follower)
    trip = next((t for t in shown if t.id == trip_id), None)
    if trip is None:
        raise ApiError(404, "trip_not_found", trips.NOT_FOUND)
    return trips.to_out(db, trip, viewer.id)


def profile_trips(db: Session, viewer: User, username: str) -> ProfileTripsOut:
    """Trips on a profile, never drafts: every dated trip for the owner; public (+ followers-only
    for followers) for everyone else, with a count of the ones they can't see."""
    owner = by_username(db, username)
    is_owner, is_follower = _can_see(db, viewer, owner.user_id)
    shown = trips.visible(db, owner.user_id, is_owner=is_owner, is_follower=is_follower)
    return ProfileTripsOut(
        items=[trips.to_out(db, t, viewer.id) for t in shown],
        hidden=trips.hidden_count(db, owner.user_id, is_follower=is_follower),
    )


def search(db: Session, viewer: User, q: str, limit: int = 20) -> list[PersonOut]:
    """Travellers whose name or username contains `q`."""
    needle = q.strip().lower().removeprefix("@")
    if len(needle) < 2:
        return []
    by_handle = list(
        db.scalars(
            select(PublicProfile.user_id)
            .where(PublicProfile.username.contains(needle, autoescape=True))
            .limit(limit)
        )
    )
    ids = list(dict.fromkeys(by_handle + auth.ids_by_name(db, needle, limit)))
    profiles = {
        p.user_id: p
        for p in db.scalars(select(PublicProfile).where(PublicProfile.user_id.in_(ids)))
    }
    users = auth.users_by_id(db, ids)
    ids = [i for i in ids if i in profiles and i in users][:limit]  # only people with a profile
    relations = _relations(db, viewer.id, ids)
    return [
        PersonOut(
            username=profiles[i].username,
            name=users[i].name,
            location=profiles[i].location,
            avatar_url=avatar_url(profiles[i]),
            relation=relations[i],
        )
        for i in ids
    ]


def feed(db: Session, viewer: User, limit: int = 30) -> list[FeedItemOut]:
    """Recent trips (with dates) that people you follow share with followers or everyone."""
    followed = list(db.scalars(select(Follow.followee_id).where(Follow.follower_id == viewer.id)))
    profiles = {
        p.user_id: p
        for p in db.scalars(select(PublicProfile).where(PublicProfile.user_id.in_(followed)))
    }
    users = auth.users_by_id(db, followed)
    items: list[tuple[datetime, FeedItemOut]] = []
    for owner_id in followed:
        if owner_id not in profiles or owner_id not in users:
            continue
        owner = PersonOut(
            username=profiles[owner_id].username,
            name=users[owner_id].name,
            location=profiles[owner_id].location,
            avatar_url=avatar_url(profiles[owner_id]),
            relation=Relation(is_me=False, following=True, follows_you=False),
        )
        for t in trips.visible(db, owner_id, is_owner=False, is_follower=True):
            items.append(
                (t.updated_at, FeedItemOut(owner=owner, trip=trips.to_out(db, t, viewer.id)))
            )
    items.sort(key=lambda pair: pair[0], reverse=True)
    return [item for _, item in items[:limit]]


def profile_countries(db: Session, viewer: User, username: str) -> ProfileCountriesOut:
    """The Countries tab: from the trips this viewer may see (as on the Trips tab)."""
    owner = by_username(db, username)
    is_owner, is_follower = _can_see(db, viewer, owner.user_id)
    shown = trips.visible(db, owner.user_id, is_owner=is_owner, is_follower=is_follower)
    names = visa.countries()
    past: dict[str, list[Trip]] = {}
    coming: dict[str, list[Trip]] = {}
    for t in shown:
        s = trips.state(t)
        if s == "past":
            past.setdefault(t.destination, []).append(t)
        elif s in ("ongoing", "upcoming"):
            coming.setdefault(t.destination, []).append(t)

    def row(code: str, group: list[Trip], when: date) -> CountryVisitOut:
        return CountryVisitOut(
            code=code,
            name=names.get(code, code),
            region=visa.region_of(code) or "Other",
            trips=len(group),
            when=when,
        )

    visited = [row(c, g, max(t.end_date for t in g if t.end_date)) for c, g in past.items()]
    want = [
        row(c, g, min(t.start_date for t in g if t.start_date))
        for c, g in coming.items()
        if c not in past
    ]
    return ProfileCountriesOut(
        visited=sorted(visited, key=lambda c: c.when, reverse=True),
        want=sorted(want, key=lambda c: c.when),
        of=len(names),
        days=sum(trips.days(t) or 0 for g in past.values() for t in g),
    )


# ---------------- for other modules ----------------


def seen_trip(db: Session, viewer: User, username: str, trip_id: str) -> tuple[Trip, PublicProfile]:
    """Someone's trip and their profile, if this viewer may see it (else it looks missing)."""
    owner = by_username(db, username)
    is_owner, is_follower = _can_see(db, viewer, owner.user_id)
    shown = trips.visible(db, owner.user_id, is_owner=is_owner, is_follower=is_follower)
    trip = next((t for t in shown if t.id == trip_id), None)
    if trip is None:
        raise ApiError(404, "trip_not_found", trips.NOT_FOUND)
    return trip, owner


def trip_by_id(db: Session, viewer: User, trip_id: str) -> tuple[Trip, PublicProfile]:
    """A trip by its id, if this viewer may see it (likes, comments and copies use this)."""
    trip = db.get(Trip, trip_id)
    if trip is None:
        raise ApiError(404, "trip_not_found", trips.NOT_FOUND)
    owner = ensure(db, auth.users_by_id(db, [trip.owner_id])[trip.owner_id])
    return seen_trip(db, viewer, owner.username, trip_id)


def following_ids(db: Session, viewer_id: str) -> list[str]:
    """The users the viewer follows."""
    return list(db.scalars(select(Follow.followee_id).where(Follow.follower_id == viewer_id)))


def people_out(db: Session, viewer: User, user_ids: list[str]) -> dict[str, PersonOut]:
    """Person cards (name, @username, place, how they relate to the viewer) by user id."""
    ids = list(dict.fromkeys(user_ids))
    users = auth.users_by_id(db, ids)
    profiles = {u.id: ensure(db, u) for u in users.values()}
    relations = _relations(db, viewer.id, list(profiles))
    return {
        i: PersonOut(
            username=profiles[i].username,
            name=users[i].name,
            location=profiles[i].location,
            avatar_url=avatar_url(profiles[i]),
            relation=relations[i],
        )
        for i in profiles
    }


# ---------------- profile photo ----------------


def avatar_url(profile: PublicProfile) -> str | None:
    """The photo's address, versioned so a new photo is never served from a browser's cache."""
    if not profile.avatar_key:
        return None
    # the stored file's random name: new for every photo
    version = profile.avatar_key.rsplit("/", 1)[-1].split(".")[0][:12]
    return f"/people/{profile.username}/avatar?v={version}"


def set_avatar(db: Session, storage: Storage, user: User, image: bytes) -> PublicProfile:
    """Keeps the new photo (already checked and squared) and removes the old one."""
    profile = ensure(db, user)
    old = profile.avatar_key
    profile.avatar_key = storage.save(f"{user_folder(user.id)}/avatar", image, "jpg")
    profile.avatar_at = utcnow()
    db.commit()
    if old:
        storage.delete(old)
    return profile


def remove_avatar(db: Session, storage: Storage, user: User) -> PublicProfile:
    profile = ensure(db, user)
    old = profile.avatar_key
    profile.avatar_key = None
    profile.avatar_at = None
    db.commit()
    if old:
        storage.delete(old)
    return profile


def avatar_of(db: Session, storage: Storage, username: str) -> bytes | None:
    """Anyone logged in may see a profile photo, like the rest of a profile."""
    profile = by_username(db, username)
    return storage.read(profile.avatar_key) if profile.avatar_key else None


# ---------------- for the account module ----------------


def follower_count(db: Session, user_id: str) -> int:
    stmt = select(func.count()).where(Follow.followee_id == user_id)
    return db.scalar(stmt) or 0


def follow_lists(db: Session, user_id: str) -> tuple[list[str], list[str]]:
    """Usernames of (followers, following), for the traveller's data export."""

    followers = (
        select(PublicProfile.username)
        .join(Follow, Follow.follower_id == PublicProfile.user_id)
        .where(Follow.followee_id == user_id)
    )
    following = (
        select(PublicProfile.username)
        .join(Follow, Follow.followee_id == PublicProfile.user_id)
        .where(Follow.follower_id == user_id)
    )
    return (
        list(db.scalars(followers.order_by(PublicProfile.username))),
        list(db.scalars(following.order_by(PublicProfile.username))),
    )


def profile_of(db: Session, user_id: str) -> PublicProfile | None:
    return db.get(PublicProfile, user_id)
