"""Trips: create, list, edit, delete; plus what other travellers may see of them."""

from datetime import UTC, date, datetime, timedelta
from typing import Literal

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.core import rate_limit
from app.core.config import get_settings
from app.core.db import aware, utcnow
from app.core.errors import ApiError, field_error
from app.core.security import hash_token, new_token
from app.core.storage import Storage, trip_folders
from app.modules.auth import service as auth
from app.modules.auth.models import User
from app.modules.mail import service as mail
from app.modules.mail.letter import Button, Letter, Note
from app.modules.profile import service as profile
from app.modules.trips.models import Trip, TripInvite, TripMember
from app.modules.trips.schemas import (
    CompanionRole,
    InviteIn,
    InviteInfoOut,
    PendingInviteOut,
    PersonWithAccessOut,
    Role,
    TripIn,
    TripOut,
    TripPeopleOut,
    TripState,
    TripUpdateIn,
    TripVisaOut,
    check_dates,
)
from app.modules.visa import service as visa

NOT_FOUND = "We couldn't find this trip. It may have been deleted."
VIEW_ONLY = "You can view this trip but not change it. Ask its owner for edit access."
OWNER_ONLY = "Only the trip's owner can change this."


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


def _visa(db: Session, trip: Trip, traveller_id: str) -> TripVisaOut | None:
    """The rule for this traveller's own main passport (companions each get their own)."""
    travel = profile.get(db, traveller_id)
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
    role = role_of(db, viewer_id, trip)
    mine = role == "owner"
    companions = db.scalar(
        select(func.count()).select_from(TripMember).where(TripMember.trip_id == trip.id)
    )
    owner_name = None
    if role and not mine:
        owner = auth.users_by_id(db, [trip.owner_id]).get(trip.owner_id)
        owner_name = owner.name if owner else None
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
        notes=trip.notes if role else None,
        visibility=trip.visibility,
        created_at=trip.created_at,
        updated_at=trip.updated_at,
        is_mine=mine,
        visa=_visa(db, trip, viewer_id) if role else None,
        published_at=trip.published_at,
        cover_url=cover_url(trip),
        role=role,
        allow_copy=trip.allow_copy,
        owner_name=owner_name,
        companions=companions or 0,
    )


def cover_url(trip: Trip) -> str | None:
    """The cover's address, versioned by the stored file's random name (never a stale cache)."""
    if not trip.cover_key:
        return None
    version = trip.cover_key.rsplit("/", 1)[-1].split(".")[0][:12]
    return f"/trips/{trip.id}/cover?v={version}"


def set_cover(db: Session, storage: Storage, owner_id: str, trip_id: str, image: bytes) -> Trip:
    """Keeps the new cover (already checked and resized) and removes the old one."""
    trip = get_own(db, owner_id, trip_id)
    old = trip.cover_key
    trip.cover_key = storage.save(f"{trip_folders(owner_id, trip_id)[0]}/cover", image, "jpg")
    db.commit()
    if old:
        storage.delete(old)
    return trip


def remove_cover(db: Session, storage: Storage, owner_id: str, trip_id: str) -> Trip:
    trip = get_own(db, owner_id, trip_id)
    old = trip.cover_key
    trip.cover_key = None
    db.commit()
    if old:
        storage.delete(old)
    return trip


def mine(db: Session, owner_id: str) -> list[Trip]:
    """The trips this traveller owns, in the My Trips order (see `_ordered`)."""
    return _ordered(list(db.scalars(select(Trip).where(Trip.owner_id == owner_id))))


def by_ids(db: Session, trip_ids: list[str]) -> list[Trip]:
    """Trips by id, for other modules' background jobs (no access check: not for requests)."""
    if not trip_ids:
        return []
    return list(db.scalars(select(Trip).where(Trip.id.in_(trip_ids))))


def with_shared(db: Session, user_id: str) -> list[Trip]:
    """My Trips: the traveller's own trips and those they joined as a companion."""
    joined = select(TripMember.trip_id).where(TripMember.user_id == user_id)
    stmt = select(Trip).where((Trip.owner_id == user_id) | Trip.id.in_(joined))
    return _ordered(list(db.scalars(stmt)))


def _ordered(trips: list[Trip]) -> list[Trip]:
    """Upcoming and ongoing soonest first, then drafts (newest first), then past (latest first)."""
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
    """A trip only its owner may use (documents, journal, sharing, deleting)."""
    trip = db.get(Trip, trip_id)
    if trip is None or trip.owner_id != owner_id:
        # someone else's trip looks exactly like a missing one
        raise ApiError(404, "trip_not_found", NOT_FOUND)
    return trip


def role_of(db: Session, user_id: str, trip: Trip) -> Role | None:
    """The traveller's place on the trip: owner, a companion's role, or None."""
    if trip.owner_id == user_id:
        return "owner"
    role = db.scalar(
        select(TripMember.role).where(TripMember.trip_id == trip.id, TripMember.user_id == user_id)
    )
    return "editor" if role == "editor" else "viewer" if role == "viewer" else None


def get_shared(
    db: Session, user_id: str, trip_id: str, need: Literal["view", "edit"] = "view"
) -> Trip:
    """A trip the owner or a companion may use: everyone on it sees the plan and bookings;
    the owner and editors change them."""
    trip = db.get(Trip, trip_id)
    role = role_of(db, user_id, trip) if trip else None
    if trip is None or role is None:
        raise ApiError(404, "trip_not_found", NOT_FOUND)
    if need == "edit" and role == "viewer":
        raise ApiError(403, "view_only", VIEW_ONLY)
    return trip


def create(db: Session, owner_id: str, data: TripIn) -> Trip:
    trip = Trip(owner_id=owner_id, **data.model_dump())
    db.add(trip)
    db.commit()
    return trip


def update(db: Session, user_id: str, trip_id: str, data: TripUpdateIn) -> Trip:
    """The owner and editors change the trip; who sees it and copying stay the owner's."""
    trip = get_shared(db, user_id, trip_id, "edit")
    sent = data.model_fields_set
    if trip.owner_id != user_id and sent & {"visibility", "allow_copy"}:
        raise ApiError(403, "owner_only", OWNER_ONLY)
    for field in ("title", "destination", "visibility", "planning_done", "allow_copy"):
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


def delete(db: Session, owner_id: str, trip_id: str, storage: Storage) -> None:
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


# ---------------- companions ----------------

INVITE_DAYS = 30
INVITES_PER_ADDRESS = 3  # emails a day to one person, from all travellers together
# the same for every invite: nothing a traveller wrote goes in the subject
INVITE_SUBJECT = "You're invited to a trip on Wayfar"
MAX_COMPANIONS = 20  # members and open invites together
INVITE_GONE = "This invite has expired or was cancelled. Ask for a new one."


def _member(db: Session, trip_id: str, user_id: str) -> TripMember | None:
    return db.scalar(
        select(TripMember).where(TripMember.trip_id == trip_id, TripMember.user_id == user_id)
    )


def _members(db: Session, trip_id: str) -> list[TripMember]:
    stmt = select(TripMember).where(TripMember.trip_id == trip_id).order_by(TripMember.created_at)
    return list(db.scalars(stmt))


def _invites(db: Session, trip_id: str) -> list[TripInvite]:
    stmt = select(TripInvite).where(TripInvite.trip_id == trip_id).order_by(TripInvite.created_at)
    return [i for i in db.scalars(stmt) if aware(i.expires_at) > utcnow()]


def _companion_role(role: str) -> CompanionRole:
    return "editor" if role == "editor" else "viewer"


def people(db: Session, viewer_id: str, trip_id: str) -> TripPeopleOut:
    """Who has access: the owner, then companions in the order they joined. Everyone on the
    trip sees the names; emails and open invites only the owner (and each their own email)."""
    trip = get_shared(db, viewer_id, trip_id)
    members = _members(db, trip_id)
    users = auth.users_by_id(db, [trip.owner_id, *(m.user_id for m in members)])
    is_owner = trip.owner_id == viewer_id
    roles: list[tuple[str, Role]] = [(trip.owner_id, "owner")]
    roles += [(m.user_id, _companion_role(m.role)) for m in members]
    listed = [
        PersonWithAccessOut(
            user_id=user_id,
            name=users[user_id].name,
            email=users[user_id].email if is_owner or user_id == viewer_id else None,
            role=role,
            is_you=user_id == viewer_id,
        )
        for user_id, role in roles
        if user_id in users
    ]
    invites = [
        PendingInviteOut(
            id=i.id, email=i.email, role=_companion_role(i.role), created_at=i.created_at
        )
        for i in (_invites(db, trip_id) if is_owner else [])
    ]
    return TripPeopleOut(people=listed, invites=invites, can_manage=is_owner)


def _check_recipient(db: Session, email: str) -> None:
    """A person gets a few invite emails a day at most, whoever sends them. Counted in the
    outbox, so every API process sees the same number."""
    if not rate_limit.enabled():
        return
    day_ago = utcnow() - timedelta(days=1)
    if mail.count_since(db, email, INVITE_SUBJECT, day_ago) >= INVITES_PER_ADDRESS:
        raise field_error(
            429,
            "invite_limit",
            "email",
            "This address can't get more invites today. Try again tomorrow.",
        )


def invite(db: Session, owner: User, trip_id: str, data: InviteIn) -> str:
    """Emails an invite link, and answers it. Inviting the same address again sends a fresh
    link (with the role chosen now); the old link stops working."""
    trip = get_own(db, owner.id, trip_id)
    if data.email == owner.email:
        raise field_error(422, "invite_yourself", "email", "That's you. You already own this trip.")
    members = _members(db, trip_id)
    for user in auth.users_by_id(db, [m.user_id for m in members]).values():
        if user.email == data.email:
            raise field_error(
                409, "already_companion", "email", f"{user.name} is already on this trip."
            )
    record = db.scalar(
        select(TripInvite).where(TripInvite.trip_id == trip_id, TripInvite.email == data.email)
    )
    if record is None:
        if len(members) + len(_invites(db, trip_id)) >= MAX_COMPANIONS:
            raise field_error(
                422,
                "trip_full",
                "email",
                f"A trip can have up to {MAX_COMPANIONS} companions and open invites.",
            )
        record = TripInvite(trip_id=trip_id, email=data.email)
        db.add(record)
    _check_recipient(db, data.email)
    token = new_token()
    record.role = data.role
    record.token_hash = hash_token(token)
    record.invited_by = owner.id
    record.created_at = utcnow()
    record.expires_at = utcnow() + timedelta(days=INVITE_DAYS)
    link = f"{get_settings().frontend_url}/invite/{token}"
    can = "plan it together" if data.role == "editor" else "see the plan"
    mail.send(
        db,
        data.email,
        INVITE_SUBJECT,
        Letter(
            "You're invited to a trip",
            [
                f"{mail.plain(owner.name)} invited you to their trip “{mail.plain(trip.title)}” on "
                f"Wayfar, so you can {can}.",
                Button("Open the invite", link),
                f"The link works for {INVITE_DAYS} days. Wayfar checks the visa rules for your own "
                "passport, and your documents stay private.",
                Note("Don't know this person?", "You can ignore this email."),
            ],
            preview=f"The link works for {INVITE_DAYS} days.",
        ),
    )
    db.commit()
    return link


def _invite_of(db: Session, trip_id: str, invite_id: str) -> TripInvite:
    record = db.get(TripInvite, invite_id)
    if record is None or record.trip_id != trip_id:
        raise ApiError(404, "invite_not_found", "This invite was already answered or cancelled.")
    return record


def set_invite_role(
    db: Session, owner_id: str, trip_id: str, invite_id: str, role: CompanionRole
) -> None:
    get_own(db, owner_id, trip_id)
    _invite_of(db, trip_id, invite_id).role = role
    db.commit()


def cancel_invite(db: Session, owner_id: str, trip_id: str, invite_id: str) -> None:
    get_own(db, owner_id, trip_id)
    db.delete(_invite_of(db, trip_id, invite_id))
    db.commit()


def set_member_role(
    db: Session, owner_id: str, trip_id: str, user_id: str, role: CompanionRole
) -> None:
    get_own(db, owner_id, trip_id)
    member = _member(db, trip_id, user_id)
    if member is None:
        raise ApiError(404, "companion_not_found", "This person is no longer on the trip.")
    member.role = role
    db.commit()


def remove_member(db: Session, viewer_id: str, trip_id: str, user_id: str) -> None:
    """The owner removes a companion, or a companion leaves the trip."""
    trip = get_shared(db, viewer_id, trip_id)
    if user_id == trip.owner_id:
        raise ApiError(422, "owner_stays", "The owner can't leave their own trip.")
    if viewer_id != user_id and trip.owner_id != viewer_id:
        raise ApiError(403, "owner_only", OWNER_ONLY)
    member = _member(db, trip_id, user_id)
    if member is None:
        raise ApiError(404, "companion_not_found", "This person is no longer on the trip.")
    db.delete(member)
    db.commit()


def _open_invite(db: Session, token: str) -> tuple[TripInvite, Trip]:
    record = db.scalar(select(TripInvite).where(TripInvite.token_hash == hash_token(token)))
    trip = db.get(Trip, record.trip_id) if record else None
    if record is None or trip is None or aware(record.expires_at) <= utcnow():
        raise ApiError(404, "invite_invalid", INVITE_GONE)
    return record, trip


def invite_info(db: Session, token: str) -> InviteInfoOut:
    record, trip = _open_invite(db, token)
    ids = [trip.owner_id, *(m.user_id for m in _members(db, trip.id))]
    users = auth.users_by_id(db, [*ids, record.invited_by])
    inviter = users.get(record.invited_by)
    return InviteInfoOut(
        email=record.email,
        role=_companion_role(record.role),
        inviter_name=inviter.name if inviter else "A traveller",
        trip_title=trip.title,
        destination=trip.destination,
        destination_name=visa.countries().get(trip.destination, trip.destination),
        start_date=trip.start_date,
        end_date=trip.end_date,
        days=days(trip),
        people=[users[i].name for i in ids if i in users],
    )


def accept_invite(db: Session, user: User, token: str) -> Trip:
    """Joins the trip. Only the invited address may: an account with a confirmed email."""
    record, trip = _open_invite(db, token)
    if user.email != record.email:
        raise ApiError(
            403,
            "invite_other_email",
            f"This invite was sent to {record.email}. Log in with that address to accept it.",
        )
    if role_of(db, user.id, trip) is None:
        db.add(TripMember(trip_id=trip.id, user_id=user.id, role=record.role))
    db.delete(record)
    db.commit()
    return trip


def decline_invite(db: Session, token: str) -> None:
    """Whoever holds the link may say no: it was sent to them."""
    record, _ = _open_invite(db, token)
    db.delete(record)
    db.commit()


# ---------------- when an owner deletes their account (the account module) ----------------


def joined(db: Session, user_id: str) -> list[Trip]:
    """The trips this traveller is a companion on."""
    ids = select(TripMember.trip_id).where(TripMember.user_id == user_id)
    return _ordered(list(db.scalars(select(Trip).where(Trip.id.in_(ids)))))


def companion_count(db: Session, trip_id: str) -> int:
    return db.scalar(select(func.count()).where(TripMember.trip_id == trip_id)) or 0


def heir(db: Session, trip: Trip) -> TripMember | None:
    """Who a trip goes to when its owner leaves: the editor who joined first, else the viewer
    who joined first; None for a trip without companions."""
    rank = case((TripMember.role == "editor", 0), else_=1)
    return db.scalar(
        select(TripMember)
        .where(TripMember.trip_id == trip.id)
        .order_by(rank, TripMember.created_at)
        .limit(1)
    )


def hand_over(db: Session, trip: Trip, heir: TripMember, old_owner: User) -> None:
    """The owner is leaving Wayfar and the trip stays with `heir`, who becomes its owner. What
    was only the old owner's goes (the caller removes their documents and journal; here their
    cover photo and the published recap), and the trip is private until the new owner decides
    otherwise. Not committed; the old owner's files are deleted with their folder."""
    new_owner = auth.users_by_id(db, [heir.user_id])[heir.user_id]
    trip.owner_id = heir.user_id
    trip.cover_key = None
    trip.published_at = None
    trip.visibility = "private"
    db.delete(heir)
    link = f"{get_settings().frontend_url}/trips/{trip.id}"
    mail.send(
        db,
        new_owner.email,
        f"{mail.plain(trip.title)} is yours now",
        Letter(
            "A shared trip is yours now",
            [
                f"Hi {mail.first_name(new_owner.name)}, {mail.plain(old_owner.name)} deleted their "
                f"Wayfar account, so “{mail.plain(trip.title)}” is now yours. You can change it, "
                "invite people and remove them.",
                Button("Open the trip", link),
                "The plan and bookings are all still there. Their documents, journal and cover "
                "photo were deleted with their account, and the trip is private for now.",
            ],
            preview="You can change it, invite people and remove them.",
        ),
    )
