from datetime import date
from typing import Annotated

from pydantic import AfterValidator, BaseModel, BeforeValidator, Field


def _clean(v: object) -> object:
    return (" ".join(v.split()) or None) if isinstance(v, str) else v


def _places(v: list[str]) -> list[str]:
    """Trimmed, empty ones dropped, each once (first spelling wins)."""
    seen: dict[str, str] = {}
    for p in v:
        name = " ".join(p.split())[:120]
        if name and name.lower() not in seen:
            seen[name.lower()] = name
    return list(seen.values())


Place = Annotated[str, Field(max_length=200)]
Title = Annotated[str, Field(max_length=120)]


class PhotoOut(BaseModel):
    id: str
    url: str


class JournalDayOut(BaseModel):
    day: date
    title: str | None
    note: str
    places: list[str]
    photos: list[PhotoOut]


class JournalDayIn(BaseModel):
    """Save a day: its title, the note and the places (all optional)."""

    # the length limit applies to text only (a pydantic constraint on `str | None` breaks on None)
    title: Annotated[Title | None, BeforeValidator(_clean)] = None
    note: Annotated[str, Field(max_length=2000)] = ""
    places: Annotated[list[Place], Field(max_length=30), AfterValidator(_places)] = []
