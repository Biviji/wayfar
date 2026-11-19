from datetime import date
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator

from app.core.types import UtcDatetime
from app.modules.people.schemas import PersonOut
from app.modules.trips.schemas import TripOut


class RecapStats(BaseModel):
    places: int  # different places: the plan's stops and the journal's places
    stops: int  # places on the map
    distance_km: int  # along the route, as the crow flies
    days: int | None
    photos: int


class StopOut(BaseModel):
    """A place on the route (from the plan), numbered in the order it was first visited."""

    order: int
    name: str
    note: str | None
    lat: float
    lng: float
    days: list[int]  # the trip's day numbers it was visited on
    photo_url: str | None


class RecapDayOut(BaseModel):
    day: date
    number: int
    title: str | None
    note: str
    places: list[str]
    photos: list[str]  # urls


class LikesOut(BaseModel):
    count: int
    liked_by_me: bool
    names: list[str]  # up to two people who liked it (newest first)


class RecapOut(BaseModel):
    trip: TripOut
    owner: PersonOut
    # the journal is shared (days and photos); the owner always sees it, as a preview
    published: bool
    stats: RecapStats
    stops: list[StopOut]
    route: list[int]  # stop indexes in the order they were travelled
    days: list[RecapDayOut]
    photos: list[str]
    likes: LikesOut
    comments: int


def _strip(v: object) -> object:
    return v.strip() if isinstance(v, str) else v


def _comment(v: str) -> str:
    if not v:
        raise ValueError("Write something first")
    if len(v) > 1000:
        raise ValueError("Keep it under 1000 characters")
    return v


class CommentIn(BaseModel):
    text: Annotated[
        str,
        BeforeValidator(lambda v: v.strip() if isinstance(v, str) else v),
        AfterValidator(_comment),
    ]


class CommentOut(BaseModel):
    id: str
    author: PersonOut
    text: str
    created_at: UtcDatetime
    can_delete: bool


class CommentsPage(BaseModel):
    items: list[CommentOut]
    total: int
    next_offset: int | None


class ActivityOut(BaseModel):
    """A line of the home feed: a journal day someone shared (photos, a note, places), or a
    trip they shared. From the people the viewer follows, and the viewer's own journal."""

    id: str  # "journal:<trip>:<day>" or "trip:<trip>"
    kind: Literal["journal", "trip"]
    at: UtcDatetime  # when it happened: the day's last change, or when the trip was shared
    owner: PersonOut
    trip: TripOut
    # a journal day
    day: date | None = None
    day_number: int | None = None
    title: str | None = None
    note: str = ""
    places: list[str] = []
    photos: list[str] = []  # urls
    likes: LikesOut
    comments: int
