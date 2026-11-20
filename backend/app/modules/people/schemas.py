import re
from datetime import date
from typing import Annotated

from pydantic import AfterValidator, BaseModel, BeforeValidator

from app.core.types import UtcDatetime
from app.modules.auth.schemas import FullName
from app.modules.trips.schemas import TripOut

USERNAME_RE = re.compile(r"^[a-z0-9](?:[a-z0-9._]*[a-z0-9])?$")
USERNAME_MESSAGE = (
    "Use 3–30 lowercase letters, numbers, dots or underscores, starting and ending with a "
    "letter or number"
)
# paths and words that must never become someone's handle
RESERVED = {
    "me", "admin", "wayfar", "support", "help", "settings", "followers", "following",
    "api", "login", "logout", "register", "null", "undefined", "about", "privacy", "terms",
}  # fmt: skip


def _strip(v: object) -> object:
    return v.strip() if isinstance(v, str) else v


def _blank_to_none(v: object) -> object:
    if isinstance(v, str):
        v = re.sub(r"[ \t]+", " ", v.strip())
        return v or None
    return v


def _username(v: str) -> str:
    v = v.lower().removeprefix("@")
    if not 3 <= len(v) <= 30 or not USERNAME_RE.match(v) or ".." in v:
        raise ValueError(USERNAME_MESSAGE)
    if v in RESERVED:
        raise ValueError("This username is reserved. Try another one")
    return v


def _bio(v: str | None) -> str | None:
    if v is None:
        return v
    v = re.sub(r"\n{3,}", "\n\n", v.replace("\r\n", "\n"))
    if len(v) > 300:
        raise ValueError("Use 300 characters or fewer")
    return v


def _location(v: str | None) -> str | None:
    if v is not None and len(v) > 60:
        raise ValueError("Use 60 characters or fewer")
    return v


Username = Annotated[str, BeforeValidator(_strip), AfterValidator(_username)]


class ProfileUpdateIn(BaseModel):
    """Edit profile. Every field is optional; only the ones sent change."""

    name: FullName | None = None
    username: Username | None = None
    bio: Annotated[str | None, BeforeValidator(_blank_to_none), AfterValidator(_bio)] = None
    location: Annotated[str | None, BeforeValidator(_blank_to_none), AfterValidator(_location)] = (
        None
    )


class ProfileStats(BaseModel):
    # trips with dates; countries of finished trips
    countries: int
    trips: int
    followers: int
    following: int


class Relation(BaseModel):
    """How the viewer relates to this person."""

    is_me: bool
    following: bool  # the viewer follows them
    follows_you: bool  # they follow the viewer


class MutualsOut(BaseModel):
    """'Followed by Ann, Dima K. and 3 others you know'."""

    names: list[str]
    usernames: list[str] = []  # each name's profile, to link to (same order)
    avatars: list[str | None] = []  # each name's profile photo, if any (same order)
    others: int


class ProfileOut(BaseModel):
    username: str
    name: str
    bio: str | None
    location: str | None
    joined: UtcDatetime
    stats: ProfileStats
    relation: Relation
    mutuals: MutualsOut
    avatar_url: str | None = None  # the profile photo, if there is one


class PersonOut(BaseModel):
    """One row in a followers / following list or search results."""

    username: str
    name: str
    location: str | None
    avatar_url: str | None = None
    relation: Relation
    since: UtcDatetime | None = None  # when they followed (followers) / were followed (following)


class PeoplePage(BaseModel):
    items: list[PersonOut]
    total: int
    next_offset: int | None


class ProfileTripsOut(BaseModel):
    items: list[TripOut]
    hidden: int  # trips shared with followers that this viewer can't see


class FeedItemOut(BaseModel):
    """A trip shared by someone you follow."""

    owner: PersonOut
    trip: TripOut


class CountryVisitOut(BaseModel):
    """A country on a traveller's Countries tab."""

    code: str  # ISO-2
    name: str
    region: str  # "Asia", "Europe", "Middle East"…
    trips: int
    # visited: when the latest trip there ended; want to go: when the next one starts
    when: date


class ProfileCountriesOut(BaseModel):
    """Countries from the trips this viewer can see: finished ones are visited, coming ones
    are where the traveller wants to go."""

    visited: list[CountryVisitOut]
    want: list[CountryVisitOut]
    # how many countries there are to visit (all destinations Wayfar knows)
    of: int
    # days spent on the visited trips
    days: int
