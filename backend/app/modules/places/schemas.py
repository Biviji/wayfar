from typing import Annotated

from pydantic import BaseModel, Field

from app.core.geo import Lat, Lng, PlaceId


class PlaceOut(BaseModel):
    """A place found by the search or under a map point."""

    id: PlaceId
    name: str  # "Sensō-ji"
    address: str  # "Denbouin Street, Taito, Tokyo 111-0032, Japan"
    lat: Lat
    lng: Lng
    # what it is, when the map data knows: "attraction", "restaurant", "railway station"…
    kind: str | None = None


class AreaOut(BaseModel):
    """Where a country is, to show it on a map before any place is picked."""

    lat: Lat
    lng: Lng
    # west, south, east, north; null when the country is too spread out to frame (islands
    # far away, or across the date line): the map centres on lat/lng instead
    bbox: tuple[float, float, float, float] | None


Query = Annotated[str, Field(min_length=2, max_length=120)]
CountryCode = Annotated[str, Field(pattern=r"^[A-Za-z]{2}$")]
