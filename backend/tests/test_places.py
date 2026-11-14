from collections.abc import Iterator

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.modules.places import service
from app.modules.places.schemas import AreaOut, LegOut, PlaceOut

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
