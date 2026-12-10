import re
import unicodedata
from datetime import date, timedelta
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ValidationInfo,
    field_validator,
)

from app.core.types import UtcDatetime
from app.modules.auth.schemas import Email
from app.modules.visa import service as visa

Visibility = Literal["private", "followers", "public"]
TripState = Literal["draft", "upcoming", "ongoing", "past"]
# owner: everything · editor: changes the plan and bookings · viewer: only looks
Role = Literal["owner", "editor", "viewer"]
CompanionRole = Literal["editor", "viewer"]
MAX_DAYS = 365
MAX_YEARS_AHEAD = 5
EARLIEST_DAY = date(1950, 1, 1)


def _strip(v: object) -> object:
    return re.sub(r"[ \t]+", " ", v.strip()) if isinstance(v, str) else v


def _blank_to_none(v: object) -> object:
    v = _strip(v)
    return v or None if isinstance(v, str) else v


# Titles are quoted in invite emails to people outside Wayfar, so they can't carry a web address.
# Mirrored in the website's features/trips/model/tripForm.ts. The email neutralises whatever
# this list of endings misses (mail.plain).
_WEB_ADDRESS = re.compile(
    r"://|\bwww\.|\w\.(?:com|net|org|info|biz|io|co|app|me|xyz|site|online|shop|top|link|click)\b",
    re.IGNORECASE,
)


def _title(v: str) -> str:
    v = " ".join(v.split())  # one line
    if not v:
        raise ValueError("Give your trip a name")
    if len(v) > 80:
        raise ValueError("Use 80 characters or fewer")
    if any(unicodedata.category(c) == "Cc" for c in v):
        raise ValueError("Use letters, numbers and punctuation")
    if _WEB_ADDRESS.search(v):
        raise ValueError("A trip name can't include a web address")
    return v


def _country(v: str) -> str:
    v = v.upper()
    if not visa.is_country(v):
        raise ValueError("Choose where you're going")
    return v


def _notes(v: str | None) -> str | None:
    if v is not None and len(v) > 500:
        raise ValueError("Use 500 characters or fewer")
    return v


Title = Annotated[str, BeforeValidator(_strip), AfterValidator(_title)]
Country = Annotated[str, BeforeValidator(_strip), AfterValidator(_country)]
Notes = Annotated[str | None, BeforeValidator(_blank_to_none), AfterValidator(_notes)]


def check_dates(start: date | None, end: date | None) -> None:
    if (start is None) != (end is None):
        raise ValueError("Choose both the first and the last day of the trip")
    if start and end:
        if end < start:
            raise ValueError("The trip can't end before it starts")
        if (end - start).days + 1 > MAX_DAYS:
            raise ValueError(f"A trip can be up to {MAX_DAYS} days")
        # past trips are fine (they count as countries visited), but not absurd years
        if start < EARLIEST_DAY:
            raise ValueError("Choose dates from 1950 onwards")
        if end > date.today() + timedelta(days=MAX_YEARS_AHEAD * 365):
            raise ValueError(f"Choose dates within the next {MAX_YEARS_AHEAD} years")


class TripIn(BaseModel):
    title: Title
    destination: Country
    start_date: date | None = None
    end_date: date | None = None
    notes: Notes = None
    visibility: Visibility = "private"
    # the new-trip steps send False; the trip stays a draft until its last step saves it
    planning_done: bool = True

    @field_validator("end_date")
    @classmethod
    def _dates(cls, end: date | None, info: ValidationInfo) -> date | None:
        check_dates(info.data.get("start_date"), end)
        return end


class TripUpdateIn(BaseModel):
    """Only the fields sent change. Send both dates (or both null) to change them."""

    title: Title | None = None
    destination: Country | None = None
    start_date: date | None = None
    end_date: date | None = None
    notes: Notes = None
    visibility: Visibility | None = None
    planning_done: bool | None = None  # True: the last planning step was saved
    allow_copy: bool | None = None  # owner only, like visibility


class TripVisaOut(BaseModel):
    """The entry rule for the owner's main passport. Shown as unconfirmed unless verified."""

    passport: str
    status: str | None  # None: no rule in the database
    max_stay_days: int | None
    verified: bool
    source_name: str | None
    source_url: str | None
    last_checked: date | None
    fit: Literal["fits", "too_long", "unknown", "not_applicable"]


class TripOut(BaseModel):
    id: str
    title: str
    destination: str
    destination_name: str
    start_date: date | None
    end_date: date | None
    days: int | None
    state: TripState
    planning_done: bool
    notes: str | None
    visibility: Visibility
    created_at: UtcDatetime
    updated_at: UtcDatetime
    is_mine: bool
    visa: TripVisaOut | None  # only on your own trips (it reveals your passport)
    # when the journal became the public recap; null while only the owner sees it
    published_at: UtcDatetime | None = None
    # the traveller's own cover photo; null: show the destination's default photo
    cover_url: str | None = None
    # your place on the trip: null when you only see it on someone's profile
    role: Role | None = None
    allow_copy: bool = True
    # on a trip shared with you: whose trip it is
    owner_name: str | None = None
    # how many travel companions (besides the owner) have joined
    companions: int = 0


# ---------------- companions ----------------


class InviteIn(BaseModel):
    email: Email
    role: CompanionRole = "editor"


class RoleIn(BaseModel):
    role: CompanionRole


class PersonWithAccessOut(BaseModel):
    user_id: str
    name: str
    # shown to the owner (who invited them) and to the person themselves
    email: str | None
    role: Role
    is_you: bool


class PendingInviteOut(BaseModel):
    id: str
    email: str
    role: CompanionRole
    created_at: UtcDatetime


class TripPeopleOut(BaseModel):
    people: list[PersonWithAccessOut]  # the owner first
    invites: list[PendingInviteOut]  # only the owner sees these
    can_manage: bool  # the owner: invites, changes roles, removes people
    # a demo that can't send email answers a new invite with its link, to pass on yourself
    invite_link: str | None = None


class InviteInfoOut(BaseModel):
    """What an invite link shows before it's accepted."""

    email: str  # the address it was sent to: accepting needs an account with it
    role: CompanionRole
    inviter_name: str
    trip_title: str
    destination: str
    destination_name: str
    start_date: date | None
    end_date: date | None
    days: int | None
    people: list[str]  # names of everyone on the trip now


class JoinedOut(BaseModel):
    trip_id: str
