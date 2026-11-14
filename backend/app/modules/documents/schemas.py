from typing import Annotated, Literal

from pydantic import BaseModel, BeforeValidator, Field

from app.core.types import UtcDatetime

Category = Literal["identity", "flights", "stays", "tickets", "other"]
FileType = Literal["pdf", "jpg", "png"]


def _clean(v: object) -> object:
    return " ".join(v.split()) if isinstance(v, str) else v


Title = Annotated[str, BeforeValidator(_clean), Field(min_length=1, max_length=120)]
Subtitle = Annotated[str, BeforeValidator(_clean), Field(max_length=200)]


class DocumentOut(BaseModel):
    id: str
    category: Category
    file_type: FileType
    title: str
    subtitle: str | None
    filename: str
    size: int
    created_at: UtcDatetime
    # the file itself (the trip's owner only)
    url: str


class DocumentUpdateIn(BaseModel):
    """Rename, move to another group, or change the line under the title."""

    title: Title | None = None
    category: Category | None = None
    subtitle: Subtitle | None = None
