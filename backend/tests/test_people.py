from datetime import date, timedelta

from fastapi.testclient import TestClient

from app.main import create_app

from .conftest import PASSWORD, register_verified


def login(client: TestClient, email: str) -> None:
    res = client.post("/auth/login", json={"email": email, "password": PASSWORD})
    assert res.status_code == 200, res.text


def two_travellers() -> tuple[TestClient, TestClient]:
    """Two browsers with their own cookies: Viktoria and Mei."""
    viktoria, mei = TestClient(create_app()), TestClient(create_app())
    register_verified(viktoria, "viktoria@example.com")
    register_verified(mei, "mei@example.com")
    mei.patch("/people/me", json={"name": "Mei Ling", "username": "meiling.eats"})
    return viktoria, mei


def test_profiles_need_a_login(client: TestClient) -> None:
    assert client.get("/people/me").status_code == 401
    assert client.get("/people/someone").status_code == 401


def test_my_profile_gets_a_username_and_never_shows_private_data(client: TestClient) -> None:
    register_verified(client)
    me = client.get("/people/me").json()
    assert me["username"] == "viktoria.ivanova"
    assert me["relation"]["is_me"] is True
    assert me["stats"] == {"countries": 0, "trips": 0, "followers": 0, "following": 0}
    text = str(me)
    assert "example.com" not in text and "email" not in me and "citizenships" not in text


def test_usernames_are_unique_and_never_from_the_email(client: TestClient) -> None:
    viktoria, _ = two_travellers()
    assert viktoria.get("/people/me").json()["username"] == "viktoria.ivanova"
    other = TestClient(create_app())
    register_verified(other, "second@example.com")  # same name "Viktoria Ivanova"
    handle = other.get("/people/me").json()["username"]
    assert handle.startswith("viktoria.ivanova") and handle != "viktoria.ivanova"
    assert "second" not in handle

    taken = other.patch("/people/me", json={"username": "MeiLing.Eats"})
    assert taken.status_code == 409
    assert taken.json()["errors"] == {"username": "This username is taken"}


def test_edit_profile_validates(client: TestClient) -> None:
    register_verified(client)
    bad = client.patch("/people/me", json={"username": "a", "bio": "x" * 301, "name": "1"})
    assert bad.status_code == 422
    assert set(bad.json()["errors"]) == {"username", "bio", "name"}
    assert client.patch("/people/me", json={"username": "me"}).status_code == 422
    markup = client.patch("/people/me", json={"name": "<b>Viktoria</b>"})
    assert markup.json()["errors"] == {"name": "Use only letters, spaces, hyphens and apostrophes"}

    res = client.patch(
        "/people/me",
        json={
            "username": "@Viktoria.Travels",
            "bio": "  Plans trips in spreadsheets ",
            "location": "",
        },
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["username"] == "viktoria.travels"
    assert body["bio"] == "Plans trips in spreadsheets"
    assert body["location"] is None
    # only the fields sent change
    client.patch("/people/me", json={"location": "Kuala Lumpur, Malaysia"})
    assert client.get("/people/me").json()["bio"] == "Plans trips in spreadsheets"


def test_follow_unfollow_and_lists() -> None:
    viktoria, mei = two_travellers()
    v_handle = viktoria.get("/people/me").json()["username"]

    res = mei.put(f"/people/{v_handle}/follow")
    assert res.status_code == 200
    assert res.json()["relation"] == {"is_me": False, "following": True, "follows_you": False}
    assert mei.put(f"/people/{v_handle}/follow").status_code == 200  # twice is fine
    assert mei.put("/people/meiling.eats/follow").status_code == 400  # not yourself

    mine = viktoria.get("/people/me").json()
    assert mine["stats"]["followers"] == 1
    followers = viktoria.get(f"/people/{v_handle}/followers").json()
    assert followers["total"] == 1
    row = followers["items"][0]
    assert row["username"] == "meiling.eats" and row["name"] == "Mei Ling"
    assert row["relation"] == {"is_me": False, "following": False, "follows_you": True}

    # follow back, then search
    viktoria.put("/people/meiling.eats/follow")
    assert viktoria.get("/people/meiling.eats").json()["relation"]["follows_you"] is True
    assert viktoria.get(f"/people/{v_handle}/followers?q=mei").json()["total"] == 1
    assert viktoria.get(f"/people/{v_handle}/followers?q=zzz").json()["total"] == 0
    assert viktoria.get(f"/people/{v_handle}/following").json()["items"][0]["username"] == (
        "meiling.eats"
    )

    mei.delete(f"/people/{v_handle}/follow")
    assert viktoria.get("/people/me").json()["stats"]["followers"] == 0


def test_remove_a_follower_and_mutuals() -> None:
    viktoria, mei = two_travellers()
    ann = TestClient(create_app())
    register_verified(ann, "ann@example.com")
    ann.patch("/people/me", json={"name": "Ann", "username": "ann.travels"})
    v_handle = viktoria.get("/people/me").json()["username"]

    # Viktoria follows Ann; Ann follows Mei → on Mei's profile Viktoria sees "Followed by Ann"
    viktoria.put("/people/ann.travels/follow")
    ann.put("/people/meiling.eats/follow")
    assert viktoria.get("/people/meiling.eats").json()["mutuals"] == {
        "names": ["Ann"],
        "usernames": ["ann.travels"],
        "avatars": [None],
        "others": 0,
    }

    mei.put(f"/people/{v_handle}/follow")
    assert viktoria.delete("/people/me/followers/meiling.eats").status_code == 204
    assert viktoria.get("/people/me").json()["stats"]["followers"] == 0
    assert mei.get(f"/people/{v_handle}").json()["relation"]["following"] is False


def test_unknown_profile(client: TestClient) -> None:
    register_verified(client)
    res = client.get("/people/nobody.here")
    assert res.status_code == 404
    assert res.json()["type"] == "profile_not_found"


def test_answers_are_never_cached(client: TestClient) -> None:
    register_verified(client)
    res = client.get("/people/me")
    assert res.headers["cache-control"] == "private, no-store"
    assert "Cookie" in res.headers["vary"]


def test_search_feed_and_follow_times() -> None:
    viktoria, mei = two_travellers()
    v_handle = viktoria.get("/people/me").json()["username"]

    found = viktoria.get("/people/search?q=mei").json()
    assert [p["username"] for p in found] == ["meiling.eats"]
    assert viktoria.get("/people/search?q=LING").json()[0]["name"] == "Mei Ling"
    assert viktoria.get("/people/search?q=m").json() == []  # too short
    assert viktoria.get("/people/search?q=%25").json() == []  # wildcards are literal

    # Mei shares trips; Viktoria's feed shows them once she follows Mei
    start = (date.today() + timedelta(days=20)).isoformat()
    end = (date.today() + timedelta(days=25)).isoformat()
    base = {"destination": "JP", "start_date": start, "end_date": end}
    mei.post("/trips", json={**base, "title": "Public", "visibility": "public"})
    mei.post("/trips", json={**base, "title": "For followers", "visibility": "followers"})
    mei.post("/trips", json={**base, "title": "Private"})
    assert viktoria.get("/people/me/feed").json() == []
    viktoria.put("/people/meiling.eats/follow")
    feed = viktoria.get("/people/me/feed").json()
    assert sorted(i["trip"]["title"] for i in feed) == ["For followers", "Public"]
    assert feed[0]["owner"]["username"] == "meiling.eats"
    assert feed[0]["trip"]["visa"] is None  # never someone else's passport

    mei.put(f"/people/{v_handle}/follow")
    row = viktoria.get(f"/people/{v_handle}/followers").json()["items"][0]
    assert row["since"] is not None
    assert row["since"].endswith(("Z", "+00:00"))  # UTC, so browsers show the right time


def test_countries_tab_follows_what_the_viewer_may_see() -> None:
    viktoria, mei = two_travellers()

    def trip(destination: str, start: int, end: int, visibility: str = "public") -> None:
        res = mei.post(
            "/trips",
            json={
                "title": f"{destination} trip",
                "destination": destination,
                "start_date": (date.today() + timedelta(days=start)).isoformat(),
                "end_date": (date.today() + timedelta(days=end)).isoformat(),
                "visibility": visibility,
            },
        )
        assert res.status_code == 201, res.text

    trip("JP", -40, -31)  # 10 days
    trip("JP", -10, -8)  # 3 days, the latest
    trip("AF", -100, -96, "followers")  # 5 days
    trip("GE", -200, -199, "private")
    trip("TH", 30, 35)  # coming: want to go
    trip("JP", 50, 52)  # coming, but visited already

    own = mei.get("/people/meiling.eats/countries").json()
    assert [c["code"] for c in own["visited"]] == ["JP", "AF", "GE"]  # the latest first
    japan = own["visited"][0]
    assert (japan["name"], japan["region"], japan["trips"]) == ("Japan", "Asia", 2)
    assert japan["when"] == (date.today() - timedelta(days=8)).isoformat()
    assert [c["code"] for c in own["want"]] == ["TH"]
    assert own["of"] == 199
    assert own["days"] == 10 + 3 + 5 + 2

    # someone else sees only public trips, and the profile count says the same
    seen = viktoria.get("/people/meiling.eats/countries").json()
    assert [c["code"] for c in seen["visited"]] == ["JP"]
    assert viktoria.get("/people/meiling.eats").json()["stats"]["countries"] == 1
    # a follower sees the followers-only trip too (never the private one)
    viktoria.put("/people/meiling.eats/follow")
    seen = viktoria.get("/people/meiling.eats/countries").json()
    assert [c["code"] for c in seen["visited"]] == ["JP", "AF"]
    assert viktoria.get("/people/meiling.eats").json()["stats"]["countries"] == 2
    assert viktoria.get("/people/nobody.here/countries").status_code == 404


def test_every_destination_has_a_region() -> None:
    from app.modules.visa.regions import REGION_OF
    from app.modules.visa.service import countries

    assert set(countries()) <= set(REGION_OF)


def test_drafts_never_show_on_a_profile() -> None:
    viktoria, mei = two_travellers()
    viktoria.put("/people/meiling.eats/follow")

    def trip(title: str, planning_done: bool) -> str:
        res = mei.post(
            "/trips",
            json={
                "title": title,
                "destination": "JP",
                "start_date": (date.today() + timedelta(days=10)).isoformat(),
                "end_date": (date.today() + timedelta(days=14)).isoformat(),
                "visibility": "public",
                "planning_done": planning_done,
            },
        )
        assert res.status_code == 201, res.text
        return res.json()["id"]

    trip("Tokyo", planning_done=True)
    draft = trip("Still planning", planning_done=False)

    for who in (mei, viktoria):  # not even the owner sees it there
        items = who.get("/people/meiling.eats/trips").json()["items"]
        assert [t["title"] for t in items] == ["Tokyo"]
        assert who.get(f"/people/meiling.eats/trips/{draft}").status_code == 404
        assert who.get("/people/meiling.eats").json()["stats"]["trips"] == 1
    # it's still under the owner's own trips
    assert draft in [t["id"] for t in mei.get("/trips").json()]
