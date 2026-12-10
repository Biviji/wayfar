import re
from datetime import date, timedelta

from fastapi.testclient import TestClient

from app.core.db import SessionLocal
from app.main import create_app
from app.modules.trips.models import Trip

from .conftest import last_mail, register, register_verified


def day(offset: int) -> str:
    return (date.today() + timedelta(days=offset)).isoformat()


def browser(email: str, name: str | None = None) -> TestClient:
    """A signed-up traveller with their own cookies."""
    client = TestClient(create_app())
    register_verified(client, email)
    if name:
        client.patch("/people/me", json={"name": name})
    return client


def japan(client: TestClient) -> str:
    res = client.post(
        "/trips",
        json={
            "title": "Japan Trip",
            "destination": "JP",
            "start_date": day(10),
            "end_date": day(24),
        },
    )
    assert res.status_code == 201, res.text
    return res.json()["id"]


def invite_token(email: str) -> str:
    match = re.search(r"/invite/([\w-]+)", last_mail(email).body)
    assert match, last_mail(email).body
    return match.group(1)


def join(owner: TestClient, trip_id: str, guest: TestClient, email: str, role: str) -> None:
    res = owner.post(f"/trips/{trip_id}/invites", json={"email": email, "role": role})
    assert res.status_code == 201, res.text
    res = guest.post(f"/invites/{invite_token(email)}/accept")
    assert res.status_code == 200, res.text


def test_invite_accept_and_see_the_trip() -> None:
    viktoria, ann = browser("viktoria@example.com"), browser("ann@example.com", "Ann Lee")
    tid = japan(viktoria)

    res = viktoria.post(
        f"/trips/{tid}/invites", json={"email": " Ann@Example.com ", "role": "editor"}
    )
    assert res.status_code == 201, res.text
    assert [i["email"] for i in res.json()["invites"]] == ["ann@example.com"]
    mail = last_mail("ann@example.com")
    assert mail.subject == "You're invited to a trip on Wayfar"
    assert "“Japan Trip”" in mail.body

    # the link shows the trip before anyone logs in
    token = invite_token("ann@example.com")
    info = TestClient(create_app()).get(f"/invites/{token}")
    assert info.status_code == 200, info.text
    assert info.json()["trip_title"] == "Japan Trip"
    assert info.json()["role"] == "editor" and info.json()["email"] == "ann@example.com"

    assert ann.get(f"/trips/{tid}").status_code == 404  # not before accepting
    res = ann.post(f"/invites/{token}/accept")
    assert res.status_code == 200 and res.json() == {"trip_id": tid}
    # the link is used up
    assert ann.post(f"/invites/{token}/accept").status_code == 404

    trip = ann.get(f"/trips/{tid}").json()
    assert trip["role"] == "editor" and not trip["is_mine"]
    assert trip["owner_name"] == "Viktoria Ivanova"
    assert [t["id"] for t in ann.get("/trips").json()] == [tid]  # in My Trips
    assert viktoria.get(f"/trips/{tid}").json()["companions"] == 1

    people = viktoria.get(f"/trips/{tid}/people").json()
    assert [(p["name"], p["role"]) for p in people["people"]] == [
        ("Viktoria Ivanova", "owner"),
        ("Ann Lee", "editor"),
    ]
    assert people["invites"] == [] and people["can_manage"]
    # companions see names, not the others' emails or open invites
    seen = ann.get(f"/trips/{tid}/people").json()
    assert not seen["can_manage"]
    assert [p["email"] for p in seen["people"]] == [None, "ann@example.com"]


def test_editors_change_the_plan_viewers_only_look() -> None:
    viktoria = browser("viktoria@example.com")
    ann, dima = browser("ann@example.com"), browser("dima@example.com")
    tid = japan(viktoria)
    join(viktoria, tid, ann, "ann@example.com", "editor")
    join(viktoria, tid, dima, "dima@example.com", "viewer")

    item = {"day": day(10), "title": "Arrive at Narita", "category": "transport"}
    assert ann.post(f"/trips/{tid}/items", json=item).status_code == 201
    assert ann.post(f"/trips/{tid}/bookings/places", json={"title": "Senso-ji"}).status_code == 201
    assert ann.patch(f"/trips/{tid}", json={"title": "Japan with Ann"}).status_code == 200

    assert len(dima.get(f"/trips/{tid}/items").json()) == 1
    assert len(dima.get(f"/trips/{tid}/bookings").json()) == 1
    res = dima.post(f"/trips/{tid}/items", json=item)
    assert res.status_code == 403 and res.json()["type"] == "view_only"
    assert dima.patch(f"/trips/{tid}", json={"title": "Mine"}).status_code == 403

    # who sees it, copying, documents and deleting stay with the owner
    assert ann.patch(f"/trips/{tid}", json={"visibility": "public"}).status_code == 403
    assert ann.patch(f"/trips/{tid}", json={"allow_copy": False}).status_code == 403
    assert ann.get(f"/trips/{tid}/documents").status_code == 404
    assert ann.delete(f"/trips/{tid}").status_code == 404
    assert ann.post(f"/trips/{tid}/invites", json={"email": "x@example.com"}).status_code == 404


def test_owner_changes_roles_removes_and_companions_leave() -> None:
    viktoria, ann = browser("viktoria@example.com"), browser("ann@example.com")
    tid = japan(viktoria)
    join(viktoria, tid, ann, "ann@example.com", "editor")
    ann_id = ann.get("/auth/me").json()["id"]

    res = viktoria.patch(f"/trips/{tid}/people/{ann_id}", json={"role": "viewer"})
    assert res.status_code == 200, res.text
    assert ann.get(f"/trips/{tid}").json()["role"] == "viewer"
    assert ann.patch(f"/trips/{tid}/people/{ann_id}", json={"role": "editor"}).status_code == 404

    # Ann leaves by herself
    assert ann.delete(f"/trips/{tid}/people/{ann_id}").status_code == 204
    assert ann.get(f"/trips/{tid}").status_code == 404
    assert ann.get("/trips").json() == []

    # invited again and removed by the owner
    join(viktoria, tid, ann, "ann@example.com", "viewer")
    assert viktoria.delete(f"/trips/{tid}/people/{ann_id}").status_code == 204
    assert ann.get(f"/trips/{tid}").status_code == 404

    owner_id = viktoria.get("/auth/me").json()["id"]
    assert viktoria.delete(f"/trips/{tid}/people/{owner_id}").status_code == 422


def test_invite_rules() -> None:
    viktoria, ann = browser("viktoria@example.com"), browser("ann@example.com")
    tid = japan(viktoria)

    res = viktoria.post(f"/trips/{tid}/invites", json={"email": "viktoria@example.com"})
    assert res.status_code == 422 and "email" in res.json()["errors"]
    res = viktoria.post(f"/trips/{tid}/invites", json={"email": "not an email"})
    assert res.status_code == 422

    # a second invite to the same address replaces the first link and its role
    viktoria.post(f"/trips/{tid}/invites", json={"email": "ann@example.com", "role": "editor"})
    first = invite_token("ann@example.com")
    res = viktoria.post(
        f"/trips/{tid}/invites", json={"email": "ann@example.com", "role": "viewer"}
    )
    assert len(res.json()["invites"]) == 1 and res.json()["invites"][0]["role"] == "viewer"
    assert ann.post(f"/invites/{first}/accept").status_code == 404
    second = invite_token("ann@example.com")

    # role of an open invite, then cancelling it
    invite_id = res.json()["invites"][0]["id"]
    res = viktoria.patch(f"/trips/{tid}/invites/{invite_id}", json={"role": "editor"})
    assert res.json()["invites"][0]["role"] == "editor"
    assert viktoria.delete(f"/trips/{tid}/invites/{invite_id}").json()["invites"] == []
    assert ann.get(f"/invites/{second}").status_code == 404

    # someone already on the trip
    join(viktoria, tid, ann, "ann@example.com", "editor")
    res = viktoria.post(f"/trips/{tid}/invites", json={"email": "ann@example.com"})
    assert res.status_code == 409


def test_only_the_invited_address_with_a_confirmed_email_accepts() -> None:
    viktoria, mei = browser("viktoria@example.com"), browser("mei@example.com")
    tid = japan(viktoria)
    viktoria.post(f"/trips/{tid}/invites", json={"email": "ann@example.com"})
    token = invite_token("ann@example.com")

    res = mei.post(f"/invites/{token}/accept")
    assert res.status_code == 403 and res.json()["type"] == "invite_other_email"

    unconfirmed = TestClient(create_app())
    register(unconfirmed, "ann@example.com")
    res = unconfirmed.post(f"/invites/{token}/accept")
    assert res.status_code == 403 and res.json()["type"] == "email_not_verified"

    assert TestClient(create_app()).post(f"/invites/{token}/accept").status_code == 401


def test_invite_emails_carry_no_links_a_traveller_wrote() -> None:
    owner = browser("viktoria@example.com", "Visit evil.example")
    tid = japan(owner)
    with SessionLocal() as db:  # a title saved before web addresses were refused
        trip = db.get(Trip, tid)
        assert trip
        trip.title = "Go to http://evil.example/x\n\nor pay.evil.example"
        db.commit()
    res = owner.post(f"/trips/{tid}/invites", json={"email": "ann@example.com"})
    assert res.status_code == 201, res.text
    mail = last_mail("ann@example.com")
    assert mail.subject == "You're invited to a trip on Wayfar"
    # the only link is ours, and the title stays on one line
    assert re.findall(r"\w+://\S+", mail.body) == [
        f"http://localhost:3100/invite/{invite_token('ann@example.com')}"
    ]
    assert "evil.example" not in mail.body
    assert "“Go to http evil. example/x or pay. evil. example”" in mail.body


def test_decline_and_deleting_the_trip_end_the_invite() -> None:
    viktoria = browser("viktoria@example.com")
    tid = japan(viktoria)
    viktoria.post(f"/trips/{tid}/invites", json={"email": "ann@example.com"})
    token = invite_token("ann@example.com")
    assert TestClient(create_app()).post(f"/invites/{token}/decline").status_code == 204
    assert viktoria.get(f"/trips/{tid}/people").json()["invites"] == []

    viktoria.post(f"/trips/{tid}/invites", json={"email": "dima@example.com"})
    token = invite_token("dima@example.com")
    assert viktoria.delete(f"/trips/{tid}").status_code == 204
    assert TestClient(create_app()).get(f"/invites/{token}").status_code == 404


def test_companions_get_the_visa_rule_for_their_own_passport() -> None:
    viktoria, ann = browser("viktoria@example.com"), browser("ann@example.com")
    for client, passport in ((viktoria, "RU"), (ann, "DE")):
        client.put(
            "/profile/travel", json={"citizenships": [passport], "passport_expiry": day(2000)}
        )
    tid = japan(viktoria)
    join(viktoria, tid, ann, "ann@example.com", "viewer")
    assert viktoria.get(f"/trips/{tid}").json()["visa"]["passport"] == "RU"
    assert ann.get(f"/trips/{tid}").json()["visa"]["passport"] == "DE"


def test_copying_follows_the_owner_setting() -> None:
    viktoria, mei = browser("viktoria@example.com"), browser("mei@example.com")
    tid = japan(viktoria)
    viktoria.patch(f"/trips/{tid}", json={"visibility": "public", "allow_copy": False})
    assert viktoria.get(f"/trips/{tid}").json()["allow_copy"] is False
    res = mei.post(f"/trips/{tid}/copy")
    assert res.status_code == 403 and res.json()["type"] == "copy_off"
    viktoria.patch(f"/trips/{tid}", json={"allow_copy": True})
    assert mei.post(f"/trips/{tid}/copy").status_code == 201
