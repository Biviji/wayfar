from datetime import date, timedelta

from fastapi.testclient import TestClient

from app.main import create_app

from .conftest import PASSWORD, last_mail, register_verified


def ready(client: TestClient, email: str = "viktoria@example.com") -> None:
    register_verified(client, email)
    expiry = (date.today() + timedelta(days=5 * 365)).isoformat()
    client.put("/profile/travel", json={"citizenships": ["RU"], "passport_expiry": expiry})


def test_saved_destinations(client: TestClient) -> None:
    assert client.get("/saved/destinations").status_code == 401
    ready(client)
    assert client.put("/saved/destinations/ge").status_code == 204
    assert client.put("/saved/destinations/GE").status_code == 204  # twice is fine
    assert client.put("/saved/destinations/JP").status_code == 204
    assert client.put("/saved/destinations/XX").status_code == 404

    start = (date.today() + timedelta(days=30)).isoformat()
    end = (date.today() + timedelta(days=40)).isoformat()
    trip = client.post(
        "/trips",
        json={"title": "Georgia", "destination": "GE", "start_date": start, "end_date": end},
    ).json()

    saved = client.get("/saved/destinations").json()
    assert [s["code"] for s in saved] == ["JP", "GE"]  # newest first
    georgia = saved[1]
    assert georgia["name"] == "Georgia" and georgia["visa"]["passport"] == "RU"
    assert georgia["trip_id"] == trip["id"]
    assert saved[0]["trip_id"] is None

    assert client.delete("/saved/destinations/JP").status_code == 204
    assert [s["code"] for s in client.get("/saved/destinations").json()] == ["GE"]


def test_saved_lists_are_per_account() -> None:
    a, b = TestClient(create_app()), TestClient(create_app())
    ready(a, "a@example.com")
    ready(b, "b@example.com")
    a.put("/saved/destinations/GE")
    assert b.get("/saved/destinations").json() == []


def test_marketing_emails_setting(client: TestClient) -> None:
    ready(client)
    assert client.get("/auth/me").json()["marketing_opt_in"] is False
    res = client.patch("/auth/me", json={"marketing_opt_in": True})
    assert res.json()["marketing_opt_in"] is True


def test_change_password_logs_out_other_devices() -> None:
    here, other = TestClient(create_app()), TestClient(create_app())
    ready(here)
    login = other.post("/auth/login", json={"email": "viktoria@example.com", "password": PASSWORD})
    assert login.status_code == 200

    wrong = here.post(
        "/auth/password", json={"current_password": "nope12345", "new_password": "Mountains2027"}
    )
    assert wrong.status_code == 400
    assert wrong.json()["errors"] == {"current_password": "This password is incorrect"}
    weak = here.post("/auth/password", json={"current_password": PASSWORD, "new_password": "short"})
    assert weak.status_code == 422

    ok = here.post(
        "/auth/password", json={"current_password": PASSWORD, "new_password": "Mountains2027"}
    )
    assert ok.status_code == 204
    assert here.get("/auth/me").status_code == 200  # this device stays logged in
    assert other.get("/auth/me").status_code == 401  # the other one is logged out
    relogin = other.post(
        "/auth/login", json={"email": "viktoria@example.com", "password": "Mountains2027"}
    )
    assert relogin.status_code == 200
    # the owner hears about it, in case it wasn't them
    assert last_mail("viktoria@example.com").subject == "Your Wayfar password was changed"


def test_guessing_the_password_in_settings_locks_and_logs_out() -> None:
    here, other = TestClient(create_app()), TestClient(create_app())
    ready(here)
    other.post("/auth/login", json={"email": "viktoria@example.com", "password": PASSWORD})
    guess = {"current_password": "guess12345", "new_password": "Mountains2027"}

    for _ in range(9):
        assert here.post("/auth/password", json=guess).status_code == 400
    # the 10th wrong guess (same limit as logging in) locks the account everywhere
    locked = here.post("/auth/password", json=guess)
    assert locked.status_code == 429
    assert here.get("/auth/me").status_code == 401
    assert other.get("/auth/me").status_code == 401
    # and the right password doesn't get in until the lock ends
    again = other.post("/auth/login", json={"email": "viktoria@example.com", "password": PASSWORD})
    assert again.status_code == 429


def test_a_right_password_resets_the_wrong_guess_count() -> None:
    here = TestClient(create_app())
    ready(here)
    wrong = {"password": "guess12345"}
    for _ in range(9):
        assert here.request("DELETE", "/auth/me", json=wrong).status_code == 400
    ok = here.post(
        "/auth/password", json={"current_password": PASSWORD, "new_password": "Mountains2027"}
    )
    assert ok.status_code == 204
    # counting starts again, so one more slip doesn't lock the account
    assert here.request("DELETE", "/auth/me", json=wrong).status_code == 400
    assert here.get("/auth/me").status_code == 200


def test_delete_account_removes_everything(client: TestClient) -> None:
    ready(client)
    client.post("/trips", json={"title": "Georgia", "destination": "GE"})
    client.put("/saved/destinations/GE")
    handle = client.get("/people/me").json()["username"]

    wrong = client.request("DELETE", "/auth/me", json={"password": "wrong-pass1"})
    assert wrong.status_code == 400
    res = client.request("DELETE", "/auth/me", json={"password": PASSWORD})
    assert res.status_code == 204
    assert client.get("/auth/me").status_code == 401

    other = TestClient(create_app())
    ready(other, "other@example.com")
    assert other.get(f"/people/{handle}").status_code == 404
    # the email can be used again
    fresh = TestClient(create_app())
    register_verified(fresh, "viktoria@example.com")
