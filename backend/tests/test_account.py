import io
import json
import zipfile

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.core.db import SessionLocal
from app.core.storage import get_storage
from app.modules.documents.models import TripDocument
from app.modules.trips.models import Trip

from . import files
from .conftest import PASSWORD, last_mail
from .test_companions import browser, japan, join

PDF = files.pdf()


def _plan(client: TestClient, trip_id: str, title: str) -> None:
    days = client.get(f"/trips/{trip_id}").json()
    res = client.post(
        f"/trips/{trip_id}/items",
        json={"day": days["start_date"], "title": title},
    )
    assert res.status_code == 201, res.text


def _passport(client: TestClient, trip_id: str) -> str:
    res = client.post(
        f"/trips/{trip_id}/documents",
        files={"file": ("passport.pdf", PDF, "application/pdf")},
    )
    assert res.status_code == 201, res.text
    return res.json()["id"]


def _storage_keys(trip_id: str) -> list[str]:
    with SessionLocal() as db:
        stmt = select(TripDocument.storage_key).where(TripDocument.trip_id == trip_id)
        return list(db.scalars(stmt))


def _delete(client: TestClient) -> None:
    res = client.request("DELETE", "/account", json={"password": PASSWORD})
    assert res.status_code == 204, res.text


def test_summary_counts_what_goes() -> None:
    viktoria = browser("viktoria@example.com", "Viktoria")
    ann = browser("ann@example.com", "Ann")
    shared = japan(viktoria)
    viktoria.post("/trips", json={"title": "Georgia", "destination": "GE"})
    join(viktoria, shared, ann, "ann@example.com", "editor")
    _passport(viktoria, shared)
    handle = viktoria.get("/people/me").json()["username"]
    assert ann.put(f"/people/{handle}/follow").status_code == 200

    res = viktoria.get("/account/summary")
    assert res.status_code == 200
    assert res.json() == {"trips": 2, "shared_trips": 1, "documents": 1, "followers": 1}
    # a companion's view counts only their own
    assert ann.get("/account/summary").json() == {
        "trips": 0,
        "shared_trips": 0,
        "documents": 0,
        "followers": 0,
    }


def test_shared_trips_stay_with_companions_without_the_owners_files() -> None:
    viktoria = browser("viktoria@example.com", "Viktoria")
    ann = browser("ann@example.com", "Ann")
    bo = browser("bo@example.com", "Bo")
    shared = japan(viktoria)
    solo = viktoria.post("/trips", json={"title": "Georgia", "destination": "GE"}).json()["id"]
    join(viktoria, shared, bo, "bo@example.com", "viewer")
    join(viktoria, shared, ann, "ann@example.com", "editor")
    _plan(viktoria, shared, "Senso-ji")
    _passport(viktoria, shared)
    _passport(viktoria, solo)
    viktoria.patch(f"/trips/{shared}", json={"visibility": "public"})
    keys = _storage_keys(shared) + _storage_keys(solo)
    assert all(get_storage().read(k) for k in keys)

    _delete(viktoria)

    # the editor who joined (even later than the viewer) owns it now; the viewer still views
    trip = ann.get(f"/trips/{shared}").json()
    assert trip["role"] == "owner"
    assert trip["visibility"] == "private"
    assert [i["title"] for i in ann.get(f"/trips/{shared}/items").json()] == ["Senso-ji"]
    assert ann.get(f"/trips/{shared}/documents").json() == []
    assert bo.get(f"/trips/{shared}").json()["role"] == "viewer"
    people = ann.get(f"/trips/{shared}/people").json()["people"]
    assert sorted((p["name"], p["role"]) for p in people) == [("Ann", "owner"), ("Bo", "viewer")]
    assert "Japan Trip is yours now" in last_mail("ann@example.com").subject
    # the trip nobody else was on is gone, and every one of the old owner's files with it
    with SessionLocal() as db:
        assert db.get(Trip, solo) is None
        assert db.scalar(select(func.count()).select_from(TripDocument)) == 0
    assert not any(get_storage().read(k) for k in keys)


def test_a_trip_with_only_viewers_goes_to_the_first_viewer() -> None:
    viktoria = browser("viktoria@example.com", "Viktoria")
    bo = browser("bo@example.com", "Bo")
    cy = browser("cy@example.com", "Cy")
    shared = japan(viktoria)
    join(viktoria, shared, bo, "bo@example.com", "viewer")
    join(viktoria, shared, cy, "cy@example.com", "viewer")

    _delete(viktoria)

    assert bo.get(f"/trips/{shared}").json()["role"] == "owner"
    assert cy.get(f"/trips/{shared}").json()["role"] == "viewer"


def test_a_wrong_password_keeps_everything() -> None:
    viktoria = browser("viktoria@example.com", "Viktoria")
    ann = browser("ann@example.com", "Ann")
    shared = japan(viktoria)
    join(viktoria, shared, ann, "ann@example.com", "editor")
    res = viktoria.request("DELETE", "/account", json={"password": "wrong-pass1"})
    assert res.status_code == 400
    assert viktoria.get(f"/trips/{shared}").json()["role"] == "owner"
    assert ann.get(f"/trips/{shared}").json()["role"] == "editor"


def test_export_has_everything_in_the_account() -> None:
    viktoria = browser("viktoria@example.com", "Viktoria")
    ann = browser("ann@example.com", "Ann")
    own = japan(viktoria)
    _plan(viktoria, own, "Senso-ji")
    _passport(viktoria, own)
    viktoria.put("/saved/destinations/GE")
    theirs = ann.post("/trips", json={"title": "Ann's / Peru", "destination": "PE"}).json()["id"]
    join(ann, theirs, viktoria, "viktoria@example.com", "viewer")
    ann_handle = ann.get("/people/me").json()["username"]
    assert viktoria.put(f"/people/{ann_handle}/follow").status_code == 200

    res = viktoria.get("/account/export")
    assert res.status_code == 200
    assert res.headers["content-type"] == "application/zip"
    assert res.headers["content-disposition"].startswith('attachment; filename="wayfar-data-')
    assert res.headers["cache-control"] == "no-store"

    z = zipfile.ZipFile(io.BytesIO(res.content))
    names = set(z.namelist())
    account = json.loads(z.read("account.json"))
    assert account["email"] == "viktoria@example.com"
    assert account["following"] == [ann_handle]
    assert [d["code"] for d in json.loads(z.read("saved.json"))] == ["GE"]
    assert "README.txt" in names

    # own trip: plan, journal and the document itself, readable
    own_dir = next(n.rsplit("/", 1)[0] for n in names if n.endswith("Japan Trip/trip.json"))
    trip = json.loads(z.read(f"{own_dir}/trip.json"))
    assert trip["trip"]["id"] == own
    assert [i["title"] for i in trip["plan"]] == ["Senso-ji"]
    assert "journal" in trip
    assert z.read(f"{own_dir}/documents/passport.pdf") == PDF

    # a trip joined as a companion: the shared plan, none of the owner's own things
    peru = next(n for n in names if "Peru" in n and n.endswith("trip.json"))
    assert "/" not in peru.removeprefix("trips/").removesuffix("/trip.json")  # no subfolder
    joined = json.loads(z.read(peru))
    assert joined["trip"]["role"] == "viewer"
    assert "journal" not in joined
    assert not any("Peru" in n and "/documents/" in n for n in names)

    # someone else can't download it
    assert TestClient(viktoria.app).get("/account/export").status_code == 401
