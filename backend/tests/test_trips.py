from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from app.main import create_app

from .conftest import register_verified


def day(offset: int) -> str:
    return (date.today() + timedelta(days=offset)).isoformat()


def ready(client: TestClient, email: str, passport: str = "RU") -> None:
    register_verified(client, email)
    res = client.put(
        "/profile/travel",
        json={"citizenships": [passport], "passport_expiry": day(5 * 365)},
    )
    assert res.status_code == 200, res.text


def japan(**extra: object) -> dict[str, object]:
    return {
        "title": "Japan Trip",
        "destination": "jp",
        "start_date": day(10),
        "end_date": day(24),
        **extra,
    }


def test_trips_need_a_login(client: TestClient) -> None:
    assert client.get("/trips").status_code == 401
    assert client.post("/trips", json=japan()).status_code == 401


def test_create_list_and_visa_for_my_passport(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    res = client.post("/trips", json=japan())
    assert res.status_code == 201, res.text
    trip = res.json()
    assert trip["destination"] == "JP" and trip["destination_name"] == "Japan"
    assert trip["days"] == 15 and trip["state"] == "upcoming" and trip["visibility"] == "private"
    assert trip["visa"]["passport"] == "RU"  # the owner's own passport
    assert trip["visa"]["fit"] in {"fits", "too_long", "unknown", "not_applicable"}

    client.post("/trips", json={"title": "Someday Georgia", "destination": "GE"})  # draft
    client.post(
        "/trips",
        json=japan(title="Istanbul", destination="TR", start_date=day(-40), end_date=day(-34)),
    )
    states = [t["state"] for t in client.get("/trips").json()]
    assert states == ["upcoming", "draft", "past"]


def test_a_trip_stays_a_draft_until_planning_is_saved(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    # the new-trip steps create it with dates but not planned yet
    trip = client.post("/trips", json=japan(planning_done=False)).json()
    assert trip["state"] == "draft" and trip["planning_done"] is False
    # the last step saves it
    res = client.patch(f"/trips/{trip['id']}", json={"planning_done": True})
    assert res.status_code == 200, res.text
    assert res.json()["state"] == "upcoming"


def test_validation(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    bad = client.post(
        "/trips",
        json={"title": " ", "destination": "XX", "start_date": day(5), "end_date": day(1)},
    )
    assert bad.status_code == 422
    errors = bad.json()["errors"]
    assert errors["title"] == "Give your trip a name"
    assert errors["destination"] == "Choose where you're going"
    assert errors["end_date"] == "The trip can't end before it starts"
    one_date = client.post("/trips", json=japan(end_date=None))
    assert one_date.json()["errors"]["end_date"] == (
        "Choose both the first and the last day of the trip"
    )
    far = client.post("/trips", json=japan(start_date="9999-01-01", end_date="9999-01-05"))
    assert far.json()["errors"]["end_date"] == "Choose dates within the next 5 years"
    old = client.post("/trips", json=japan(start_date="1900-01-01", end_date="1900-01-05"))
    assert old.json()["errors"]["end_date"] == "Choose dates from 1950 onwards"
    past = client.post("/trips", json=japan(start_date=day(-400), end_date=day(-390)))
    assert past.status_code == 201  # real past trips are fine


def test_edit_and_delete_only_your_own() -> None:
    owner, other = TestClient(create_app()), TestClient(create_app())
    ready(owner, "owner@example.com")
    ready(other, "other@example.com")
    trip_id = owner.post("/trips", json=japan()).json()["id"]

    # someone else can't read, edit or delete it — it looks missing to them
    assert other.get(f"/trips/{trip_id}").status_code == 404
    assert other.patch(f"/trips/{trip_id}", json={"title": "Mine now"}).status_code == 404
    assert other.delete(f"/trips/{trip_id}").status_code == 404
    assert other.get("/trips").json() == []

    res = owner.patch(
        f"/trips/{trip_id}", json={"title": "Spring in Japan", "visibility": "public"}
    )
    assert res.json()["title"] == "Spring in Japan" and res.json()["visibility"] == "public"
    bad = owner.patch(f"/trips/{trip_id}", json={"end_date": day(1)})
    assert bad.status_code == 422
    assert owner.delete(f"/trips/{trip_id}").status_code == 204
    assert owner.get(f"/trips/{trip_id}").status_code == 404


def test_profile_shows_only_what_the_viewer_may_see() -> None:
    owner, other = TestClient(create_app()), TestClient(create_app())
    ready(owner, "owner@example.com")
    ready(other, "other@example.com")
    owner.patch("/people/me", json={"username": "owner.travels"})
    owner.post("/trips", json=japan(title="Public", visibility="public"))
    owner.post("/trips", json=japan(title="Followers", visibility="followers"))
    owner.post("/trips", json=japan(title="Private"))
    owner.post("/trips", json={"title": "Draft", "destination": "GE", "visibility": "public"})
    owner.post(
        "/trips",
        json=japan(title="Done", destination="TR", start_date=day(-20), end_date=day(-10)),
    )

    seen = other.get("/people/owner.travels/trips").json()
    assert [t["title"] for t in seen["items"]] == ["Public"]
    assert seen["hidden"] == 1
    public_id = seen["items"][0]["id"]
    assert other.get(f"/people/owner.travels/trips/{public_id}").status_code == 200
    private_id = next(t["id"] for t in owner.get("/trips").json() if t["title"] == "Private")
    assert other.get(f"/people/owner.travels/trips/{private_id}").status_code == 404
    assert seen["items"][0]["visa"] is None and seen["items"][0]["notes"] is None  # private bits

    other.put("/people/owner.travels/follow")
    seen = other.get("/people/owner.travels/trips").json()
    assert sorted(t["title"] for t in seen["items"]) == ["Followers", "Public"]
    assert seen["hidden"] == 0

    mine = owner.get("/people/owner.travels/trips").json()
    assert "Draft" not in [t["title"] for t in mine["items"]]  # drafts stay in My Trips
    assert len(mine["items"]) == 4
    stats = owner.get("/people/me").json()["stats"]
    assert stats["trips"] == 4 and stats["countries"] == 1  # drafts don't count; TR is finished
    # others never learn private trips exist, not even as a number: the finished TR trip and
    # "Private" are private, so only "Public" and "Followers" count, and no countries
    theirs = other.get("/people/owner.travels").json()["stats"]
    assert theirs["trips"] == 2 and theirs["countries"] == 0


@pytest.mark.parametrize(
    "title",
    ["Spring in Japan", "St. Moritz & Davos", "Washington D.C.", "St.Petersburg", "3.5 days"],
)
def test_ordinary_trip_names_are_fine(client: TestClient, title: str) -> None:
    register_verified(client)
    res = client.post("/trips", json={"title": title, "destination": "JP"})
    assert res.status_code == 201 and res.json()["title"] == title


@pytest.mark.parametrize(
    "title",
    ["http://evil.example/x", "Go to www.evil.example", "evil.com", "EVIL.COM/prize", "a\x00b"],
)
def test_trip_names_refuse_web_addresses_and_control_characters(
    client: TestClient, title: str
) -> None:
    register_verified(client)
    res = client.post("/trips", json={"title": title, "destination": "JP"})
    assert res.status_code == 422 and "title" in res.json()["errors"]


def test_a_trip_name_is_one_line(client: TestClient) -> None:
    register_verified(client)
    res = client.post("/trips", json={"title": "Japan\n\nTrip", "destination": "JP"})
    assert res.json()["title"] == "Japan Trip"
