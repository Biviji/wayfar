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
    assert viktoria.get("/people/meiling.eats").json()["mutuals"] == {"names": ["Ann"], "others": 0}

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
