from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.core.errors import ApiError
from app.core.geo import Lat, Lng
from app.modules.auth.router import CurrentUser
from app.modules.places import service
from app.modules.places.local import LocalPlaces, get_local
from app.modules.places.schemas import AreaOut, CountryCode, Group, PlaceOut
from app.modules.places.schemas import Query as SearchText

router = APIRouter(prefix="/places", tags=["places"])

ProviderDep = Annotated[service.Provider | None, Depends(service.get_provider)]
LocalDep = Annotated[LocalPlaces | None, Depends(get_local)]


@router.get("/search", response_model=list[PlaceOut])
def search(
    user: CurrentUser,
    provider: ProviderDep,
    local: LocalDep,
    q: Annotated[SearchText, Query(description="What to look for, e.g. Senso-ji")],
    country: Annotated[CountryCode | None, Query(description="Only in this country")] = None,
    lat: Annotated[Lat | None, Query(description="Prefer places near here")] = None,
    lng: Annotated[Lng | None, Query()] = None,
) -> list[PlaceOut]:
    """Places matching the text: sights, restaurants, stations, streets and towns."""
    near = (lat, lng) if lat is not None and lng is not None else None
    return service.search(provider, user.id, q, country, near, local)


@router.get("/around", response_model=list[PlaceOut])
def around(
    user: CurrentUser,
    local: LocalDep,
    west: Annotated[Lng, Query()],
    south: Annotated[Lat, Query()],
    east: Annotated[Lng, Query()],
    north: Annotated[Lat, Query()],
    groups: Annotated[
        list[Group] | None, Query(description="Only these kinds, e.g. sight, food")
    ] = None,
) -> list[PlaceOut]:
    """Places in this part of the map, from our own places data (empty when zoomed out too far,
    or for a country not imported yet)."""
    if west > east or south > north:
        raise ApiError(422, "bad_area", "That part of the map is upside down.")
    return service.around(local, (west, south, east, north), set(groups) if groups else None)


@router.get("/reverse", response_model=PlaceOut | None)
def reverse(
    user: CurrentUser,
    provider: ProviderDep,
    lat: Annotated[Lat, Query()],
    lng: Annotated[Lng, Query()],
) -> PlaceOut | None:
    """What is at a point on the map (null when nothing is known there, e.g. the sea)."""
    return service.reverse(provider, user.id, lat, lng)


@router.get("/area", response_model=AreaOut | None)
def area(
    user: CurrentUser,
    provider: ProviderDep,
    country: Annotated[CountryCode, Query(description="ISO code, e.g. JP")],
    name: Annotated[SearchText, Query(description="The country's name, e.g. Japan")],
) -> AreaOut | None:
    """Where a country is on the map (null when the map data doesn't know it)."""
    return service.area(provider, user.id, name, country)
