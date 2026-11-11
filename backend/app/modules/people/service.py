"""Public profiles and follows. Names come from the auth module through its service."""

import secrets
import unicodedata
from typing import Literal

from sqlalchemy import and_, delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ApiError, field_error
from app.modules.auth import service as auth
from app.modules.auth.models import User
from app.modules.people.models import Follow, PublicProfile
from app.modules.people.schemas import (
    RESERVED,
    USERNAME_RE,
    MutualsOut,
    PeoplePage,
    PersonOut,
    ProfileOut,
    ProfileStats,
    ProfileTripsOut,
    ProfileUpdateIn,
    Relation,
)
from app.modules.trips import service as trips
from app.modules.trips.schemas import TripOut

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
        return MutualsOut(names=[], others=0)
    viewer_follows = select(Follow.followee_id).where(Follow.follower_id == viewer_id)
    ids = list(
        db.scalars(
            select(Follow.follower_id)
            .where(Follow.followee_id == target_id, Follow.follower_id.in_(viewer_follows))
            .order_by(Follow.created_at.desc())
        )
    )
    users = auth.users_by_id(db, ids[:2])
    return MutualsOut(
        names=[users[i].name for i in ids[:2] if i in users], others=max(0, len(ids) - 2)
    )


def profile_out(db: Session, viewer: User, profile: PublicProfile) -> ProfileOut:
    owner = auth.users_by_id(db, [profile.user_id])[profile.user_id]
    trip_count, country_count = trips.stats(db, profile.user_id)
    return ProfileOut(
        username=profile.username,
        name=owner.name,
        bio=profile.bio,
        location=profile.location,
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
        stmt = select(Follow.follower_id).where(Follow.followee_id == owner.user_id)
    else:
        stmt = select(Follow.followee_id).where(Follow.follower_id == owner.user_id)
    ids = list(db.scalars(stmt.order_by(Follow.created_at.desc())))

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
            relation=relations[i],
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
    """Trips on a profile: everything for the owner; public (+ followers-only for followers)
    for everyone else, with a count of the ones they can't see."""
    owner = by_username(db, username)
    is_owner, is_follower = _can_see(db, viewer, owner.user_id)
    shown = trips.visible(db, owner.user_id, is_owner=is_owner, is_follower=is_follower)
    return ProfileTripsOut(
        items=[trips.to_out(db, t, viewer.id) for t in shown],
        hidden=trips.hidden_count(db, owner.user_id, is_follower=is_follower),
    )
