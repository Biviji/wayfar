"""A point on the map, shared by the schemas of anything that has a place."""

from typing import Annotated, Self

from pydantic import BaseModel, Field, model_validator

Lat = Annotated[float, Field(ge=-90, le=90)]
Lng = Annotated[float, Field(ge=-180, le=180)]
PlaceId = Annotated[str, Field(min_length=1, max_length=100)]


class Located(BaseModel):
    """Where a place is, when it was picked from the map or the place search.

    Places typed by hand have none: they show in lists, but not as pins on the map.
    """

    lat: Lat | None = None
    lng: Lng | None = None
    # the map provider's id for the place (e.g. "poi.55138918"), to find it again
    place_id: PlaceId | None = None

    @model_validator(mode="after")
    def _both_or_neither(self) -> Self:
        if (self.lat is None) != (self.lng is None):
            raise ValueError("Send both lat and lng, or neither")
        if self.place_id is not None and self.lat is None:
            raise ValueError("A place id needs its lat and lng")
        return self
