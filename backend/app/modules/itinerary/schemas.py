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

Category = Literal["sightseeing", "food", "transport", "shopping", "stay", "other"]


def _strip(v: object) -> object:
    return re.sub(r"[ \t]+", " ", v.strip()) if isinstance(v, str) else v


def _blank_to_none(v: object) -> object:
    v = _strip(v)
    return v or None if isinstance(v, str) else v


def _title(v: str) -> str:
    if not v:
        raise ValueError("Say what you're doing, e.g. Visit Senso-ji Temple")
    if len(v) > 120:
        raise ValueError("Use 120 characters or fewer")
    return v


def _max(n: int):  # type: ignore[no-untyped-def]
    def check(v: str | None) -> str | None:
        if v is not None and len(v) > n:
            raise ValueError(f"Use {n} characters or fewer")
        return v

    return check


Title = Annotated[str, BeforeValidator(_strip), AfterValidator(_title)]
Place = Annotated[str | None, BeforeValidator(_blank_to_none), AfterValidator(_max(200))]
Notes = Annotated[str | None, BeforeValidator(_blank_to_none), AfterValidator(_max(1000))]


def check_times(start: time | None, end: time | None) -> None:
    if end is not None and start is None:
        raise ValueError("Add a start time first")
    if start is not None and end is not None and end <= start:
        raise ValueError("The end time must be after the start")


class ItemIn(Located):
    day: date
    start_time: time | None = None
    end_time: time | None = None
    title: Title
    category: Category = "sightseeing"
    place: Place = None
    notes: Notes = None
    on_map: bool = True

    @field_validator("end_time")
    @classmethod
    def _times(cls, end: time | None, info: ValidationInfo) -> time | None:
        check_times(info.data.get("start_time"), end)
        return end


class ItemUpdateIn(Located):
    """Only the fields sent change. Send null to clear a time, the place or the notes.

    Changing the place without sending lat/lng clears its pin (it was typed by hand).
    """

    day: date | None = None
    start_time: time | None = None
    end_time: time | None = None
    title: Title | None = None
    category: Category | None = None
    place: Place = None
    notes: Notes = None
    on_map: bool | None = None


class ReorderIn(BaseModel):
    """A day's activities in their new order (all of them, each once)."""

    day: date
    ids: Annotated[list[str], Field(min_length=1, max_length=50)]


class ItemOut(BaseModel):
    id: str
    trip_id: str
    day: date
    start_time: time | None
    end_time: time | None
    title: str
    category: Category
    place: str | None
    notes: str | None
    lat: Lat | None
    lng: Lng | None
    place_id: PlaceId | None
    on_map: bool
    created_at: UtcDatetime
    updated_at: UtcDatetime
