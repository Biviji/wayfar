from collections.abc import Iterator
from datetime import date, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.storage import LocalStorage, get_storage
from app.main import create_app

from . import files
from .conftest import register_verified

PNG = files.png()


def iso(offset: int) -> str:
    return (date.today() + timedelta(days=offset)).isoformat()


@pytest.fixture
def pair(tmp_path: Path) -> Iterator[tuple[TestClient, TestClient, str]]:
    """Viktoria with a public Georgia trip (a plan and a journal), and Mei, who can see it."""
    storage = LocalStorage(tmp_path)

    def browser() -> TestClient:
        app = create_app()
        app.dependency_overrides[get_storage] = lambda: storage
        return TestClient(app)

    viktoria, mei = browser(), browser()
    register_verified(viktoria, "viktoria@example.com")
    register_verified(mei, "mei@example.com")
    viktoria.patch("/people/me", json={"username": "viktoria"})
    mei.patch("/people/me", json={"name": "Mei Ling"})
    res = viktoria.post(
        "/trips",
        json={
            "title": "Georgia wine route",
            "destination": "GE",
            "start_date": iso(-5),
            "end_date": iso(-1),
            "visibility": "public",
        },
    )
    trip = res.json()["id"]
    plan = [
        (-5, "Narikala Fortress", "Narikala Fortress, Tbilisi", 41.688, 44.809, "sightseeing"),
        (-5, "Hotel Stamba", "Tbilisi", 41.706, 44.787, "stay"),  # never public
        (-4, "Jvari Monastery", "Mtskheta", 41.838, 44.733, "sightseeing"),
        (-3, "Narikala Fortress", "Narikala Fortress, Tbilisi", 41.688, 44.809, "sightseeing"),
        (-2, "Sighnaghi walls", "Sighnaghi", 41.619, 45.922, "sightseeing"),
        (-2, "No pin cafe", None, None, None, "food"),
    ]
    for offset, title, place, lat, lng, category in plan:
        r = viktoria.post(
            f"/trips/{trip}/items",
            json={
                "day": iso(offset),
                "title": title,
                "place": place,
                "lat": lat,
                "lng": lng,
                "category": category,
            },
        )
        assert r.status_code == 201, r.text
    viktoria.put(
        f"/trips/{trip}/journal/{iso(-5)}",
        json={"title": "Tbilisi", "note": "Sulphur baths.", "places": ["Narikala Fortress"]},
    )
    r = viktoria.post(
        f"/trips/{trip}/journal/{iso(-5)}/photos", files={"file": ("a.png", PNG, "image/png")}
    )
    assert r.status_code == 201, r.text
    yield viktoria, mei, trip


def test_the_route_is_public_the_journal_only_once_published(
    pair: tuple[TestClient, TestClient, str],
) -> None:
    viktoria, mei, trip = pair
    url = f"/people/viktoria/trips/{trip}/recap"

    seen = mei.get(url).json()
    names = [s["name"] for s in seen["stops"]]
    # the plan's pinned places, in order of first visit; no stays, nothing without a pin
    assert names == ["Narikala Fortress", "Jvari Monastery", "Sighnaghi walls"]
    assert seen["stops"][0]["days"] == [1, 3]
    assert seen["stops"][0]["note"] == "Tbilisi"
    assert seen["route"] == [0, 1, 0, 2]
    assert 110 < seen["stats"]["distance_km"] < 150  # 2 × Tbilisi–Mtskheta + Sighnaghi
    assert seen["published"] is False
    assert seen["days"] == [] and seen["photos"] == []
    assert seen["owner"]["username"] == "viktoria"

    # the owner sees a preview with the journal
    preview = viktoria.get(url).json()
    assert preview["days"][0]["title"] == "Tbilisi" and len(preview["photos"]) == 1
    assert preview["stops"][0]["photo_url"] == preview["photos"][0]
    photo = preview["photos"][0]
    assert mei.get(photo).status_code == 404  # not shared yet

    assert viktoria.put(f"/trips/{trip}/recap").json()["published_at"] is not None
    shared = mei.get(url).json()
    assert shared["published"] is True and shared["stats"]["photos"] == 1
    assert shared["stats"]["places"] == 3
    assert mei.get(photo).status_code == 200

    # private again: nobody else sees the trip at all
    viktoria.patch(f"/trips/{trip}", json={"visibility": "private"})
    assert mei.get(url).status_code == 404


def test_likes_and_comments(pair: tuple[TestClient, TestClient, str]) -> None:
    viktoria, mei, trip = pair
    assert viktoria.put(f"/trips/{trip}/like").status_code == 409  # not your own
    liked = mei.put(f"/trips/{trip}/like").json()
    assert liked == {"count": 1, "liked_by_me": True, "names": []}
    assert mei.put(f"/trips/{trip}/like").json()["count"] == 1  # twice is once
    assert viktoria.get(f"/people/viktoria/trips/{trip}/recap").json()["likes"]["names"] == [
        "Mei Ling"
    ]
    assert mei.delete(f"/trips/{trip}/like").json()["count"] == 0

    assert mei.post(f"/trips/{trip}/comments", json={"text": "  "}).status_code == 422
    c = mei.post(f"/trips/{trip}/comments", json={"text": "Was the car easy to rent?"}).json()
    assert c["author"]["name"] == "Mei Ling" and c["can_delete"] is True
    viktoria.post(f"/trips/{trip}/comments", json={"text": "Very easy."})
    page = mei.get(f"/trips/{trip}/comments").json()
    assert [x["text"] for x in page["items"]] == ["Was the car easy to rent?", "Very easy."]
    assert page["items"][1]["can_delete"] is False
    assert mei.delete(f"/trips/{trip}/comments/{page['items'][1]['id']}").status_code == 403
    # the trip's owner can remove any comment
    assert viktoria.delete(f"/trips/{trip}/comments/{c['id']}").status_code == 204
    assert viktoria.get(f"/people/viktoria/trips/{trip}/recap").json()["comments"] == 1


def test_copy_makes_a_draft_with_the_places(pair: tuple[TestClient, TestClient, str]) -> None:
    _, mei, trip = pair
    res = mei.post(f"/trips/{trip}/copy")
    assert res.status_code == 201, res.text
    copy = res.json()
    assert copy["is_mine"] and copy["state"] == "draft" and copy["destination"] == "GE"
    assert copy["title"] == "Georgia wine route (copy)"
    places = mei.get(f"/trips/{copy['id']}/bookings").json()
    assert [p["title"] for p in places] == [
        "Narikala Fortress",
        "Jvari Monastery",
        "Sighnaghi walls",
        "No pin cafe",
    ]
    assert places[0]["lat"] == pytest.approx(41.688)


def test_feed_shows_published_journal_days_of_people_you_follow(
    pair: tuple[TestClient, TestClient, str],
) -> None:
    viktoria, mei, trip = pair
    # not following yet: nothing
    assert mei.get("/feed").json() == []

    assert mei.put("/people/viktoria/follow").status_code == 200
    feed = mei.get("/feed").json()
    # the shared trip, but no journal before it's published
    assert [a["kind"] for a in feed] == ["trip"]
    assert feed[0]["owner"]["username"] == "viktoria"

    viktoria.put(f"/trips/{trip}/recap")
    feed = mei.get("/feed").json()
    day = next(a for a in feed if a["kind"] == "journal")
    assert day["id"] == f"journal:{trip}:{iso(-5)}"
    assert day["day_number"] == 1 and day["title"] == "Tbilisi"
    assert day["note"] == "Sulphur baths." and day["places"] == ["Narikala Fortress"]
    assert len(day["photos"]) == 1 and mei.get(day["photos"][0]).status_code == 200
    # newest first: the journal day was written after the trip was created
    assert feed[0]["kind"] == "journal"

    # the owner sees their own journal day, not their own trip
    own = viktoria.get("/feed").json()
    assert [a["kind"] for a in own] == ["journal"]

    # a private trip leaves everyone's feed
    viktoria.patch(f"/trips/{trip}", json={"visibility": "private"})
    assert mei.get("/feed").json() == []
    assert viktoria.get("/feed").json() == []
