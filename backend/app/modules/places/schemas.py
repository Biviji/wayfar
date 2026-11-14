from typing import Annotated, Literal

from pydantic import BaseModel, Field

from app.core.geo import Lat, Lng, PlaceId

# what kind of activity a place makes (and which map filter shows it)
Group = Literal["sight", "food", "shop", "transport", "stay", "other"]


class PlaceOut(BaseModel):
    """A place found by the search or under a map point."""

    id: PlaceId
    name: str  # "Sensō-ji"
    address: str  # "Denbouin Street, Taito, Tokyo 111-0032, Japan"
    lat: Lat
    lng: Lng
    # what it is, when the map data knows: "attraction", "restaurant", "railway station"…
    kind: str | None = None
    # from our own places data; null from the map provider's search
    group: Group | None = None


class AreaOut(BaseModel):
    """Where a country is, to show it on a map before any place is picked."""

    lat: Lat
    lng: Lng
    # west, south, east, north; null when the country is too spread out to frame (islands
    # far away, or across the date line): the map centres on lat/lng instead
    bbox: tuple[float, float, float, float] | None


class LegOut(BaseModel):
    """The roads from one stop to the next."""

    # [lng, lat] points along the roads, from the first stop to the second
    path: list[tuple[float, float]]
    metres: float
    seconds: float


class RouteOut(BaseModel):
    """The roads between stops, in order: one leg per pair of stops (null when there is no road
    route, e.g. across the sea, or too far to drive)."""

    legs: list[LegOut | None]


Query = Annotated[str, Field(min_length=2, max_length=120)]
CountryCode = Annotated[str, Field(pattern=r"^[A-Za-z]{2}$")]
_POINT = r"-?\d{1,3}(\.\d+)?,-?\d{1,3}(\.\d+)?"
# "lat,lng|lat,lng|…": 2 to 25 stops in order
Via = Annotated[str, Field(max_length=1000, pattern=rf"^{_POINT}(\|{_POINT}){{1,24}}$")]
