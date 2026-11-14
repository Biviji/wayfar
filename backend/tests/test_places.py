from collections.abc import Iterator
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.modules.places import service
from app.modules.places.local import LocalPlaces, get_local
from app.modules.places.schemas import AreaOut, LegOut, PlaceOut
from scripts import import_places

from .test_itinerary import item, trip_id
from .test_trips import ready

SENSOJI = PlaceOut(
    id="poi.55138918",
    name="Sensō-ji",
    address="Denbouin Street, Taito, Tokyo 111-0032, Japan",
    lat=35.7134,
    lng=139.7955,
    kind="attraction",
)


class FakeProvider:
    def __init__(self) -> None:
        self.searches: list[tuple[str, str | None, tuple[float, float] | None]] = []
        self.broken = False

    def search(
        self, q: str, country: str | None, near: tuple[float, float] | None
    ) -> list[PlaceOut]:
        if self.broken:
            raise service.ProviderError("down")
        self.searches.append((q, country, near))
        return [SENSOJI] if "senso" in q.lower() else []

    def reverse(self, lat: float, lng: float) -> PlaceOut | None:
        return SENSOJI if lat > 0 else None

    def area(self, name: str, country: str) -> AreaOut | None:
        self.searches.append((name, country, None))
        return AreaOut(lat=35.0, lng=139.0, bbox=(129.0, 30.0, 146.0, 46.0)) if country else None


@pytest.fixture(autouse=True)
def fresh_places() -> Iterator[None]:
    service.reset()
    yield
    service.reset()


@pytest.fixture
def fake() -> FakeProvider:
    return FakeProvider()


@pytest.fixture
def client(fake: FakeProvider) -> TestClient:
    app = create_app()
    app.dependency_overrides[service.get_provider] = lambda: fake
    app.dependency_overrides[get_local] = lambda: None  # not the real imported file
    return TestClient(app)


def test_places_need_a_login(client: TestClient) -> None:
    assert client.get("/places/search", params={"q": "senso"}).status_code == 401
    assert client.get("/places/reverse", params={"lat": 1, "lng": 1}).status_code == 401


def test_search_finds_places_and_remembers_repeats(client: TestClient, fake: FakeProvider) -> None:
    ready(client, "viktoria@example.com")
    res = client.get(
        "/places/search", params={"q": "  Senso-ji  ", "country": "jp", "lat": 35.68, "lng": 139.7}
    )
    assert res.status_code == 200, res.text
    assert res.json() == [SENSOJI.model_dump()]
    assert fake.searches == [("Senso-ji", "jp", (35.68, 139.7))]

    # the same search again (other case, map moved a few metres) comes from the cache
    again = client.get(
        "/places/search",
        params={"q": "senso-ji", "country": "JP", "lat": 35.6801, "lng": 139.7002},
    )
    assert again.json() == res.json()
    assert len(fake.searches) == 1

    assert client.get("/places/search", params={"q": "nowhere"}).json() == []


def test_search_text_and_points_are_checked(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    assert client.get("/places/search", params={"q": "a"}).status_code == 422
    assert client.get("/places/search", params={"q": "x" * 121}).status_code == 422
    assert client.get("/places/search", params={"q": "ok", "country": "JPN"}).status_code == 422
    assert client.get("/places/reverse", params={"lat": 91, "lng": 0}).status_code == 422


def test_reverse_gives_the_place_at_a_point(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    res = client.get("/places/reverse", params={"lat": 35.7134, "lng": 139.7955})
    assert res.json()["name"] == "Sensō-ji"
    assert client.get("/places/reverse", params={"lat": -10, "lng": 0}).json() is None


def test_area_frames_a_country_once(client: TestClient, fake: FakeProvider) -> None:
    ready(client, "viktoria@example.com")
    for _ in range(2):
        res = client.get("/places/area", params={"country": "JP", "name": "Japan"})
        assert res.json() == {"lat": 35.0, "lng": 139.0, "bbox": [129.0, 30.0, 146.0, 46.0]}
    assert fake.searches == [("Japan", "JP", None)]


def test_wide_countries_are_framed_by_their_centre() -> None:
    usa = {"center": [-98.5, 39.8], "bbox": [144.4, -14.8, -64.4, 71.6]}
    assert service._area(usa).bbox is None
    georgia = {"center": [43.4, 42.3], "bbox": [39.9, 41.1, 46.7, 43.6]}
    assert service._area(georgia).bbox == (39.9, 41.1, 46.7, 43.6)


def test_each_traveller_gets_a_fair_share(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(service.get_settings(), "places_per_minute", 2)
    ready(client, "viktoria@example.com")
    for q in ("senso one", "senso two"):
        assert client.get("/places/search", params={"q": q}).status_code == 200
    res = client.get("/places/search", params={"q": "senso three"})
    assert res.status_code == 429
    assert int(res.headers["Retry-After"]) > 0
    # cached searches don't count
    assert client.get("/places/search", params={"q": "senso one"}).status_code == 200


def test_without_a_key_or_a_provider_search_says_so(client: TestClient, fake: FakeProvider) -> None:
    ready(client, "viktoria@example.com")
    fake.broken = True
    res = client.get("/places/search", params={"q": "senso"})
    assert res.status_code == 502
    assert "Type the place instead" in res.json()["detail"]

    client.app.dependency_overrides[service.get_provider] = lambda: None  # type: ignore[attr-defined]
    assert client.get("/places/search", params={"q": "senso"}).status_code == 503


def test_maptiler_answers_become_places(monkeypatch: pytest.MonkeyPatch) -> None:
    feature = {
        "id": "poi.55138918",
        "text": "Sensō-ji",
        "place_name": "Sensō-ji, Denbouin Street, , Taito, Tokyo 111-0032, Japan",
        "center": [139.7955, 35.7134],
        "properties": {"categories": ["attraction", "place of worship"]},
    }
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json={"features": [feature]})

    tiler = service.MapTiler("secret-key")
    tiler._http = httpx.Client(transport=httpx.MockTransport(handler))
    assert tiler.search("Senso ji/temple", "JP", (35.68, 139.7)) == [SENSOJI]
    url = seen[0].url
    # the text is one path segment: a "/" in it can't reach another endpoint
    assert url.raw_path.split(b"?")[0] == b"/geocoding/Senso%20ji%2Ftemple.json"
    assert url.params["country"] == "jp"
    assert url.params["proximity"] == "139.7,35.68"

    def failing(request: httpx.Request) -> httpx.Response:
        return httpx.Response(403, text="Invalid key secret-key")

    tiler._http = httpx.Client(transport=httpx.MockTransport(failing))
    with pytest.raises(service.ProviderError) as error:
        tiler.reverse(1, 2)
    assert "secret-key" not in str(error.value)


# ---- coordinates on plan items and bookings


def test_a_plan_item_keeps_the_picked_place(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    tid = trip_id(client)
    pin = {"lat": SENSOJI.lat, "lng": SENSOJI.lng, "place_id": SENSOJI.id}
    res = client.post(f"/trips/{tid}/items", json=item(place="Sensō-ji", **pin))
    assert res.status_code == 201, res.text
    body = res.json()
    assert (body["lat"], body["lng"], body["place_id"]) == (35.7134, 139.7955, "poi.55138918")

    # other changes keep the pin
    iid = body["id"]
    res = client.patch(f"/trips/{tid}/items/{iid}", json={"title": "Temple visit"})
    assert res.json()["lat"] == 35.7134
    # a place typed by hand has no pin
    res = client.patch(f"/trips/{tid}/items/{iid}", json={"place": "Asakusa somewhere"})
    assert (res.json()["lat"], res.json()["place_id"]) == (None, None)


def test_coordinates_come_in_pairs(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    tid = trip_id(client)
    for bad in ({"lat": 35.7}, {"place_id": "poi.1"}, {"lat": 95, "lng": 0}):
        res = client.post(f"/trips/{tid}/items", json=item(**bad))
        assert res.status_code == 422, bad


def test_bookings_keep_the_picked_place(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    tid = trip_id(client)
    res = client.post(
        f"/trips/{tid}/bookings/places",
        json={"title": "Sensō-ji", "address": SENSOJI.address, "lat": 35.7134, "lng": 139.7955},
    )
    assert res.status_code == 201, res.text
    assert res.json()["lng"] == 139.7955

    # a ticket put on the plan takes its pin along
    from .test_trips import day

    res = client.post(
        f"/trips/{tid}/bookings/tickets",
        json={
            "title": "Skytree",
            "start_date": day(11),
            "address": "Tokyo Skytree",
            "lat": 35.7101,
            "lng": 139.8107,
            "add_to_plan": True,
        },
    )
    assert res.status_code == 201, res.text
    planned = client.get(f"/trips/{tid}/items").json()
    assert [(i["title"], i["lat"]) for i in planned] == [("Skytree", 35.7101)]


# ---- roads between stops


class FakeRouter:
    def __init__(self) -> None:
        self.asked: list[list[tuple[float, float]]] = []

    def route(self, points: list[tuple[float, float]]) -> list[LegOut | None]:
        self.asked.append(points)
        return [
            LegOut(path=[(a[1], a[0]), (b[1], b[0])], metres=1000, seconds=120)
            for a, b in zip(points, points[1:], strict=False)
        ]


def test_route_follows_roads_and_skips_flights(client: TestClient) -> None:
    roads = FakeRouter()
    client.app.dependency_overrides[service.get_router] = lambda: roads  # type: ignore[attr-defined]
    ready(client, "viktoria@example.com")
    # Tokyo → Asakusa → Osaka (a long trip) → Osaka castle
    via = "35.68,139.76|35.7134,139.7955|34.69,135.5|34.6873,135.5262"
    res = client.get("/places/route", params={"via": via})
    assert res.status_code == 200, res.text
    legs = res.json()["legs"]
    assert [leg is not None for leg in legs] == [True, False, True]
    assert legs[0]["path"][0] == [139.76, 35.68]
    # two stretches of nearby stops, one request each; a repeat comes from the cache
    assert len(roads.asked) == 2
    client.get("/places/route", params={"via": via})
    assert len(roads.asked) == 2


def test_route_points_are_checked(client: TestClient) -> None:
    client.app.dependency_overrides[service.get_router] = lambda: FakeRouter()  # type: ignore[attr-defined]
    ready(client, "viktoria@example.com")
    for via in ["35.68,139.76", "35,139|x,1", "95,139|35,139", "35,139;36,139"]:
        assert client.get("/places/route", params={"via": via}).status_code == 422, via
    client.app.dependency_overrides[service.get_router] = lambda: None  # type: ignore[attr-defined]
    res = client.get("/places/route", params={"via": "35,139|35.1,139"})
    assert res.status_code == 503


def test_osrm_answers_become_legs() -> None:
    answer = {
        "code": "Ok",
        "routes": [
            {
                "legs": [
                    {
                        "distance": 1500.5,
                        "duration": 300,
                        "steps": [
                            {"geometry": {"coordinates": [[139.7601, 35.6801], [139.77, 35.69]]}},
                            {"geometry": {"coordinates": [[139.77, 35.69], [139.7954, 35.7133]]}},
                        ],
                    }
                ]
            }
        ],
    }
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json=answer)

    osrm = service.Osrm("https://osrm.test/route/v1/driving/")
    osrm._http = httpx.Client(transport=httpx.MockTransport(handler))
    [leg] = osrm.route([(35.68, 139.76), (35.7134, 139.7955)])
    assert seen[0].url.path == "/route/v1/driving/139.76,35.68;139.7955,35.7134"
    assert leg is not None
    # from the pin, along the roads (no repeats), to the next pin
    assert leg.path == [
        (139.76, 35.68),
        (139.7601, 35.6801),
        (139.77, 35.69),
        (139.7954, 35.7133),
        (139.7955, 35.7134),
    ]
    assert leg.metres == 1500.5

    osrm._http = httpx.Client(
        transport=httpx.MockTransport(lambda r: httpx.Response(400, json={"code": "NoRoute"}))
    )
    assert osrm.route([(1, 1), (2, 2)]) == [None]
    osrm._http = httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(500)))
    with pytest.raises(service.ProviderError):
        osrm.route([(1, 1), (2, 2)])


# ---- our own places (Foursquare's open data)


def _fsq(
    id: str, name: str, lat: float, lng: float, labels: list[str], **more: object
) -> dict[str, object]:
    return {
        "fsq_place_id": id,
        "name": name,
        "latitude": lat,
        "longitude": lng,
        "address": more.get("address"),
        "locality": "Kabul",
        "region": "Kabul Province",
        "country": more.get("country", "AF"),
        "fsq_category_labels": labels,
        "website": more.get("website"),
        "tel": None,
        "date_refreshed": None,
    }


GARDENS = _fsq(
    "a1",
    "Bagh-e Babur",
    34.5026,
    69.1584,
    ["Landmarks and Outdoors > Park > Garden"],
    website="https://x",
    address="Babur St",
)
ROWS = [
    GARDENS,
    _fsq(
        "a2",
        "Kabul Coffee House",
        34.53,
        69.17,
        ["Dining and Drinking > Cafe, Coffee, and Tea House > Café"],
    ),
    _fsq("a3", "Serena Hotel", 34.52, 69.18, ["Travel and Transportation > Lodging > Hotel"]),
    _fsq("a4", "Some Accountants", 34.52, 69.18, ["Business and Professional Services > Office"]),
    _fsq(
        "a5",
        "Shah-Do Shamshira Mosque",
        34.515,
        69.177,
        ["Community and Government > Spiritual Center > Mosque"],
    ),
    _fsq("j1", "Café Tokyo", 35.7, 139.7, ["Dining and Drinking > Café"], country="JP"),
]


@pytest.fixture
def ours(tmp_path: Path) -> LocalPlaces:
    db = tmp_path / "places.sqlite"
    counts = import_places.import_countries(db, ["AF"], ROWS, "2026-10-15")
    # offices and other countries are left out
    assert counts == {"AF": 4}
    return LocalPlaces(db)


def test_import_keeps_trip_places_and_replaces_a_country(tmp_path: Path) -> None:
    db = tmp_path / "places.sqlite"
    import_places.import_countries(db, ["AF"], ROWS, "r1")
    import_places.import_countries(db, ["AF"], [GARDENS], "r2")
    places = LocalPlaces(db)
    assert places.countries() == {"AF"}
    assert [p.name for p in places.search("bagh", "AF", None)] == ["Bagh-e Babur"]
    assert places.search("coffee", "AF", None) == []  # gone with the old import


def test_our_places_are_searched_by_name_and_category(ours: LocalPlaces) -> None:
    [cafe] = ours.search("cafe", "AF", None)  # "Café" by its category, accents or not
    assert cafe.name == "Kabul Coffee House"
    assert cafe.group == "food"
    assert cafe.id == "fsq.a2"
    [garden] = ours.search("bagh e bab", "af", None)  # each word as a start
    assert garden.address == "Babur St, Kabul, Kabul Province"
    assert ours.search("cafe", "JP", None) == []
    assert ours.search("!!", "AF", None) == []


def test_around_lists_the_places_on_screen(ours: LocalPlaces) -> None:
    box = (69.1, 34.4, 69.3, 34.6)
    names = [p.name for p in ours.around(box)]
    assert names[0] == "Bagh-e Babur"  # the most complete record first
    assert len(names) == 4
    assert [p.name for p in ours.around(box, {"stay"})] == ["Serena Hotel"]
    assert ours.around((69.0, 34.0, 70.0, 35.0)) == []  # too far out


def test_search_puts_our_places_first_without_doubles(
    fake: FakeProvider, ours: LocalPlaces
) -> None:
    near_ours = PlaceOut(id="poi.1", name="Bagh-e Babur", address="", lat=34.5027, lng=69.1585)
    elsewhere = PlaceOut(id="poi.2", name="Babur Street", address="", lat=34.51, lng=69.16)
    fake.search = lambda q, country, near: [near_ours, elsewhere]  # type: ignore[method-assign]
    found = service.search(fake, "u1", "babur", "AF", None, ours)
    assert [p.id for p in found] == ["fsq.a1", "poi.2"]
    # the provider down: ours still answer
    fake.broken = True
    service.reset()
    fake.search = FakeProvider.search.__get__(fake)  # type: ignore[method-assign]
    assert [p.id for p in service.search(fake, "u1", "babur", "AF", None, ours)] == ["fsq.a1"]
    # no provider at all: ours alone
    assert service.search(None, "u1", "hotel", "AF", None, ours)[0].name == "Serena Hotel"


def test_around_endpoint(client: TestClient, ours: LocalPlaces) -> None:
    ready(client, "viktoria@example.com")
    box = {"west": 69.1, "south": 34.4, "east": 69.3, "north": 34.6}
    assert client.get("/places/around", params=box).json() == []  # nothing imported
    client.app.dependency_overrides[get_local] = lambda: ours  # type: ignore[attr-defined]
    res = client.get("/places/around", params={**box, "groups": ["food", "sight"]})
    assert res.status_code == 200, res.text
    assert {p["name"] for p in res.json()} == {
        "Bagh-e Babur",
        "Kabul Coffee House",
        "Shah-Do Shamshira Mosque",
    }
    assert client.get("/places/around", params={**box, "west": 70}).status_code == 422


def test_import_reads_parquet(tmp_path: Path) -> None:
    import duckdb

    file = tmp_path / "places.parquet"
    duckdb.sql(
        "SELECT * FROM (VALUES"
        " ('a1', 'Bagh-e Babur', 34.5, 69.15, NULL, 'Kabul', NULL, 'AF',"
        "  ['Landmarks and Outdoors > Park'], NULL, NULL, NULL::DATE, NULL::DATE, NULL::VARCHAR[]),"
        " ('a2', 'Closed Cafe', 34.5, 69.15, NULL, 'Kabul', NULL, 'AF',"
        "  ['Dining and Drinking > Café'], NULL, NULL, NULL, DATE '2024-01-01', NULL),"
        " ('a3', 'Flagged Cafe', 34.5, 69.15, NULL, 'Kabul', NULL, 'AF',"
        "  ['Dining and Drinking > Café'], NULL, NULL, NULL, NULL, ['duplicate']),"
        " ('j1', 'Senso-ji', 35.7, 139.79, NULL, 'Tokyo', NULL, 'JP',"
        "  ['Community and Government > Spiritual Center > Buddhist Temple'],"
        "  NULL, NULL, NULL, NULL, NULL))"
        " AS t(fsq_place_id, name, latitude, longitude, address, locality, region, country,"
        " fsq_category_labels, website, tel, date_refreshed, date_closed, unresolved_flags)"
    ).write_parquet(str(file))
    rows = list(import_places.rows_from(str(file), ["AF"], None))
    assert [r["name"] for r in rows] == ["Bagh-e Babur"]
