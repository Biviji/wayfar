"""Trip documents are kept only until the trip is over: a reminder two days before the end,
deleted the day after, and no new ones on a finished trip."""

from collections.abc import Iterator
from datetime import date, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.db import SessionLocal
from app.core.storage import LocalStorage, get_storage
from app.main import create_app
from app.modules.documents import service as documents

from .conftest import last_mail
from .test_documents_journal import PDF, a_trip, iso


@pytest.fixture
def storage(tmp_path: Path) -> LocalStorage:
    return LocalStorage(tmp_path)


@pytest.fixture
def client(storage: LocalStorage) -> Iterator[TestClient]:
    app = create_app()
    app.dependency_overrides[get_storage] = lambda: storage
    yield TestClient(app)


TODAY = date.today()


def upload(client: TestClient, trip: str) -> dict[str, str]:
    res = client.post(
        f"/trips/{trip}/documents", files={"file": ("passport.pdf", PDF, "application/pdf")}
    )
    assert res.status_code == 201, res.text
    return res.json()


def test_documents_are_deleted_the_day_after_the_trip(
    client: TestClient, storage: LocalStorage, tmp_path: Path
) -> None:
    trip = a_trip(client, start=-3, end=1)  # ends tomorrow
    doc = upload(client, trip)
    files_before = list(tmp_path.rglob("*.pdf"))
    assert len(files_before) == 1

    with SessionLocal() as db:
        # tomorrow is still the trip: nothing goes (the return boarding pass is needed)
        assert documents.purge_finished(db, storage, TODAY + timedelta(days=1)) == 0
        # the day after the end: the documents go
        assert documents.purge_finished(db, storage, TODAY + timedelta(days=2)) == 1
        assert documents.purge_finished(db, storage, TODAY + timedelta(days=2)) == 0

    assert client.get(f"/trips/{trip}/documents").json() == []
    assert client.get(doc["url"]).status_code == 404
    assert list(tmp_path.rglob("*.pdf")) == []  # the file itself is gone
    assert client.get(f"/trips/{trip}").status_code == 200  # the trip stays


def test_trips_without_dates_keep_their_documents(
    client: TestClient, storage: LocalStorage
) -> None:
    a_trip(client)  # signs up
    res = client.post("/trips", json={"title": "Someday", "destination": "IS"})
    assert res.status_code == 201, res.text
    trip = res.json()["id"]
    upload(client, trip)
    with SessionLocal() as db:
        assert documents.purge_finished(db, storage, TODAY + timedelta(days=3650)) == 0
    assert len(client.get(f"/trips/{trip}/documents").json()) == 1


def test_no_documents_on_a_finished_trip(client: TestClient) -> None:
    trip = a_trip(client, start=-10, end=-1)  # ended yesterday
    res = client.post(f"/trips/{trip}/documents", files={"file": ("p.pdf", PDF, "application/pdf")})
    assert res.status_code == 409
    assert res.json()["type"] == "trip_finished"
    # the last day of a trip still takes documents
    today = a_trip_for(client, end=0)
    upload(client, today)


def a_trip_for(client: TestClient, end: int) -> str:
    res = client.post(
        "/trips",
        json={
            "title": "Day trip",
            "destination": "JP",
            "start_date": iso(-1),
            "end_date": iso(end),
        },
    )
    assert res.status_code == 201, res.text
    return str(res.json()["id"])


def test_a_reminder_two_days_before_the_end_once(client: TestClient) -> None:
    trip = a_trip(client, start=-3, end=2)  # ends in two days
    upload(client, trip)
    upload(client, trip)
    later = a_trip_for(client, end=5)  # ends in five days: not yet
    upload(client, later)

    with SessionLocal() as db:
        assert documents.remind_before_deletion(db) == 1
        assert documents.remind_before_deletion(db) == 0  # once per trip

    mail = last_mail("viktoria@example.com")
    assert "before they're deleted" in mail.subject
    assert "2 files will be deleted on" in mail.body
    assert f"/trips/{trip}/documents" in mail.body

    # the later trip gets its reminder when its time comes
    with SessionLocal() as db:
        assert documents.remind_before_deletion(db, TODAY + timedelta(days=3)) == 1


def test_no_reminder_without_documents(client: TestClient) -> None:
    a_trip(client, start=-3, end=1)
    with SessionLocal() as db:
        assert documents.remind_before_deletion(db) == 0
