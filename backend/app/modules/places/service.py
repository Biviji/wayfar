"""Place search and the address of a map point, through a map provider (MapTiler).

The browser never talks to the provider for these: the key stays on the server, repeated
searches come from a cache, and each traveller gets a fair share of searches. Only the search
text, the trip's country and map points are sent: nothing about the traveller. Roads between
stops come from a road router (OSRM) the same way.
"""

import logging
import math
import threading
import time
from collections import OrderedDict, deque
from functools import lru_cache
from typing import Any, Protocol, cast
from urllib.parse import quote

import httpx

from app.core.config import get_settings
from app.core.errors import ApiError
from app.modules.places.local import LocalPlaces
from app.modules.places.schemas import AreaOut, Group, LegOut, PlaceOut, RouteOut

# httpx logs each request URL, and MapTiler's URLs carry the key
logging.getLogger("httpx").setLevel(logging.WARNING)

UNAVAILABLE = "Place search isn't working right now. Type the place instead."


class ProviderError(Exception):
    """The map provider didn't answer, or answered with something unexpected."""


class Provider(Protocol):
    def search(
        self, q: str, country: str | None, near: tuple[float, float] | None
    ) -> list[PlaceOut]: ...

    def reverse(self, lat: float, lng: float) -> PlaceOut | None: ...

    def area(self, name: str, country: str) -> AreaOut | None: ...


def _place(feature: dict[str, Any]) -> PlaceOut:
    name = str(feature["text"])
    full = str(feature.get("place_name") or name)
    # "Sensō-ji, Denbouin Street, Taito…" → "Denbouin Street, Taito…"; drop empty parts
    parts = [p.strip() for p in full.split(",")]
    if parts and parts[0] == name:
        parts = parts[1:]
    address = ", ".join(p for p in parts if p)
    lng, lat = feature["center"]
    categories = feature.get("properties", {}).get("categories") or []
    return PlaceOut(
        id=str(feature["id"])[:100],
        name=name,
        address=address,
        lat=float(lat),
        lng=float(lng),
        kind=str(categories[0]) if categories else None,
    )


class MapTiler:
    URL = "https://api.maptiler.com/geocoding/"
    # sights, restaurants and stations first; streets and towns too
    TYPES = "poi,address,place,locality,municipality"

    def __init__(self, key: str) -> None:
        self._key = key
        self._http = httpx.Client(timeout=6)

    def _get(self, path: str, params: dict[str, str]) -> list[dict[str, Any]]:
        try:
            res = self._http.get(
                self.URL + path, params={"key": self._key, "language": "en", **params}
            )
            res.raise_for_status()
            features = res.json()["features"]
        except (httpx.HTTPError, ValueError, KeyError) as error:
            # never pass the provider's message on: it can include the request URL (the key)
            raise ProviderError(type(error).__name__) from None
        return list(features)

    def search(
        self, q: str, country: str | None, near: tuple[float, float] | None
    ) -> list[PlaceOut]:
        params = {"limit": "10", "types": self.TYPES}
        if country:
            params["country"] = country.lower()
        if near:
            params["proximity"] = f"{near[1]},{near[0]}"
        return [_place(f) for f in self._get(f"{quote(q, safe='')}.json", params)]

    def reverse(self, lat: float, lng: float) -> PlaceOut | None:
        found = self._get(f"{lng},{lat}.json", {"limit": "1"})
        return _place(found[0]) if found else None

    def area(self, name: str, country: str) -> AreaOut | None:
        found = self._get(
            f"{quote(name, safe='')}.json",
            {"limit": "1", "types": "country", "country": country.lower()},
        )
        return _area(found[0]) if found else None


@lru_cache(maxsize=1)
def _maptiler(key: str) -> MapTiler:
    return MapTiler(key)  # one client, so connections are reused


# wider than this (degrees of longitude), a country is framed by its centre instead
MAX_FRAME = 40


def _area(feature: dict[str, Any]) -> AreaOut:
    lng, lat = feature["center"]
    box = feature.get("bbox")
    bbox = None
    if box and len(box) == 4:
        w, s, e, n = (float(v) for v in box)
        if w < e and e - w <= MAX_FRAME:
            bbox = (w, s, e, n)
    return AreaOut(lat=float(lat), lng=float(lng), bbox=bbox)


def get_provider() -> Provider | None:
    """The configured provider, or None without a key (tests swap in a fake one)."""
    key = get_settings().maptiler_key
    return _maptiler(key) if key else None


# ---- cache and fair use (per server process: fine for one process, Redis when there are more)

CACHE_SIZE = 1000
CACHE_SECONDS = 24 * 60 * 60

_lock = threading.Lock()
_cache: OrderedDict[tuple[object, ...], tuple[float, object]] = OrderedDict()
_recent: dict[str, deque[float]] = {}


def _cached(key: tuple[object, ...]) -> object | None:
    with _lock:
        hit = _cache.get(key)
        if hit is None or hit[0] < time.monotonic():
            return None
        _cache.move_to_end(key)
        return hit[1]


def _remember(key: tuple[object, ...], value: object) -> None:
    with _lock:
        _cache[key] = (time.monotonic() + CACHE_SECONDS, value)
        _cache.move_to_end(key)
        while len(_cache) > CACHE_SIZE:
            _cache.popitem(last=False)


def _take_turn(user_id: str) -> None:
    limit = get_settings().places_per_minute
    now = time.monotonic()
    with _lock:
        times = _recent.setdefault(user_id, deque())
        while times and times[0] <= now - 60:
            times.popleft()
        if len(times) >= limit:
            wait = max(1, int(times[0] + 60 - now) + 1)
            raise ApiError(
                429,
                "too_many_searches",
                f"That's a lot of searches. Try again in {wait} seconds.",
                headers={"Retry-After": str(wait)},
            )
        times.append(now)


def reset() -> None:
    """Forget the cache and the counts (tests)."""
    with _lock:
        _cache.clear()
        _recent.clear()


def _need(provider: Provider | None) -> Provider:
    if provider is None:
        raise ApiError(503, "places_off", "Place search isn't set up yet. Type the place instead.")
    return provider


# how many places a search lists, and how close two finds must be to be the same place
SEARCH_LIMIT = 15
SAME_PLACE_METRES = 150


def _merge(ours: list[PlaceOut], theirs: list[PlaceOut]) -> list[PlaceOut]:
    """Our places first, then the provider's that aren't one of ours (same name, close by)."""
    out = list(ours)
    for t in theirs:
        if not any(
            o.name.casefold() == t.name.casefold()
            and _metres((o.lat, o.lng), (t.lat, t.lng)) < SAME_PLACE_METRES
            for o in ours
        ):
            out.append(t)
    return out[:SEARCH_LIMIT]


def search(
    provider: Provider | None,
    user_id: str,
    q: str,
    country: str | None = None,
    near: tuple[float, float] | None = None,
    local: LocalPlaces | None = None,
) -> list[PlaceOut]:
    """Places matching the text: from our own places data (free, no limit) and the provider
    (streets, towns and anything ours misses)."""
    if provider is None and local is None:
        _need(provider)
    q = " ".join(q.split())
    # nearby points round to ~1 km so a moving map keeps hitting the cache
    near = (round(near[0], 2), round(near[1], 2)) if near else None
    key = ("search", q.casefold(), (country or "").upper(), near)
    hit = _cached(key)
    if hit is not None:
        return list(cast(list[PlaceOut], hit))
    ours = local.search(q, country, near, limit=10) if local else []
    theirs: list[PlaceOut] = []
    if provider is not None:
        _take_turn(user_id)
        try:
            theirs = provider.search(q, country, near)
        except ProviderError:
            if not ours:
                raise ApiError(502, "places_unavailable", UNAVAILABLE) from None
    found = _merge(ours, theirs)
    _remember(key, found)
    return found


def around(
    local: LocalPlaces | None,
    box: tuple[float, float, float, float],
    groups: set[Group] | None,
) -> list[PlaceOut]:
    """Our places in this part of the map (none before any country is imported)."""
    if local is None:
        return []
    # ~100 m steps, so a map nudged a little reuses the answer
    box = (
        math.floor(box[0] * 1000) / 1000,
        math.floor(box[1] * 1000) / 1000,
        math.ceil(box[2] * 1000) / 1000,
        math.ceil(box[3] * 1000) / 1000,
    )
    key = ("around", box, tuple(sorted(groups or ())))
    hit = _cached(key)
    if hit is not None:
        return list(cast(list[PlaceOut], hit))
    found = local.around(box, groups)
    _remember(key, found)
    return found


def reverse(provider: Provider | None, user_id: str, lat: float, lng: float) -> PlaceOut | None:
    p = _need(provider)
    # ~10 m: the same spot clicked twice is one lookup
    key = ("reverse", round(lat, 4), round(lng, 4))
    hit = _cached(key)
    if hit is not None:
        return hit if isinstance(hit, PlaceOut) else None
    _take_turn(user_id)
    try:
        found = p.reverse(lat, lng)
    except ProviderError:
        raise ApiError(502, "places_unavailable", UNAVAILABLE) from None
    _remember(key, found or False)
    return found


def area(provider: Provider | None, user_id: str, name: str, country: str) -> AreaOut | None:
    p = _need(provider)
    key = ("area", country.upper())
    hit = _cached(key)
    if hit is not None:
        return hit if isinstance(hit, AreaOut) else None
    _take_turn(user_id)
    try:
        found = p.area(" ".join(name.split()), country)
    except ProviderError:
        raise ApiError(502, "places_unavailable", UNAVAILABLE) from None
    _remember(key, found or False)
    return found


# ---- roads between stops (OSRM)


class Router(Protocol):
    def route(self, points: list[tuple[float, float]]) -> list[LegOut | None]: ...


# farther apart than this (straight line), two stops are a flight or a long trip: no roads
MAX_LEG_METRES = 300_000


def _metres(a: tuple[float, float], b: tuple[float, float]) -> float:
    """Roughly how far apart two (lat, lng) points are (fine for this check)."""
    k = math.cos(math.radians((a[0] + b[0]) / 2))
    return math.hypot((a[0] - b[0]) * 111_000, (a[1] - b[1]) * 111_000 * k)


class Osrm:
    """An OSRM server's /route service, e.g. https://router.project-osrm.org/route/v1/driving."""

    def __init__(self, url: str) -> None:
        self._url = url.rstrip("/")
        self._http = httpx.Client(timeout=8, headers={"User-Agent": "Wayfar trip planner"})

    def route(self, points: list[tuple[float, float]]) -> list[LegOut | None]:
        where = ";".join(f"{lng},{lat}" for lat, lng in points)
        try:
            res = self._http.get(
                f"{self._url}/{where}",
                params={"overview": "false", "steps": "true", "geometries": "geojson"},
            )
            body = res.json()
            if body.get("code") in ("NoRoute", "NoSegment"):
                return [None] * (len(points) - 1)
            res.raise_for_status()
            legs = body["routes"][0]["legs"]
            out: list[LegOut | None] = []
            for i, leg in enumerate(legs):
                a, b = points[i], points[i + 1]
                # from the pin itself, along the roads, to the next pin
                path = [(a[1], a[0])]
                for step in leg["steps"]:
                    for lng, lat in step["geometry"]["coordinates"]:
                        p = (round(float(lng), 5), round(float(lat), 5))
                        if p != path[-1]:
                            path.append(p)
                path.append((b[1], b[0]))
                out.append(
                    LegOut(path=path, metres=float(leg["distance"]), seconds=float(leg["duration"]))
                )
        except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError) as error:
            raise ProviderError(type(error).__name__) from None
        if len(out) != len(points) - 1:
            raise ProviderError("legs")
        return out


@lru_cache(maxsize=1)
def _osrm(url: str) -> Osrm:
    return Osrm(url)


def get_router() -> Router | None:
    """The configured road router, or None when routes are off (tests swap in a fake one)."""
    url = get_settings().routing_url
    return _osrm(url) if url else None


def route(router: Router | None, user_id: str, points: list[tuple[float, float]]) -> RouteOut:
    """Roads between the stops in order. Legs too long to drive, or that the router can't
    find, are null (the map draws those as a plain curve)."""
    if router is None:
        raise ApiError(503, "routes_off", "Routes aren't set up yet.")
    # ~10 m: the same stops are one lookup
    points = [(round(lat, 4), round(lng, 4)) for lat, lng in points]
    key = ("route", tuple(points))
    hit = _cached(key)
    if hit is not None:
        return cast(RouteOut, hit)
    # only legs short enough to drive go to the router; each stretch of those in one request
    near = [_metres(points[i], points[i + 1]) <= MAX_LEG_METRES for i in range(len(points) - 1)]
    legs: list[LegOut | None] = [None] * (len(points) - 1)
    i = 0
    while i < len(near):
        if not near[i]:
            i += 1
            continue
        j = i
        while j < len(near) and near[j]:
            j += 1
        _take_turn(user_id)
        try:
            legs[i:j] = router.route(points[i : j + 1])
        except ProviderError:
            raise ApiError(502, "routes_unavailable", "Routes aren't working right now.") from None
        i = j
    found = RouteOut(legs=legs)
    _remember(key, found)
    return found
