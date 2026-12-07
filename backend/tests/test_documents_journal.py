import re
from collections.abc import Iterator
from datetime import date, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.storage import LocalStorage, get_storage
from app.main import create_app

from . import files
from .conftest import last_mail
from .test_trips import ready

PDF = files.pdf()
JPG = files.jpg()
PNG = files.png()


def iso(offset: int) -> str:
    return (date.today() + timedelta(days=offset)).isoformat()


@pytest.fixture
def storage(tmp_path: Path) -> LocalStorage:
    return LocalStorage(tmp_path)


@pytest.fixture
def client(storage: LocalStorage) -> Iterator[TestClient]:
    app = create_app()
    app.dependency_overrides[get_storage] = lambda: storage
    yield TestClient(app)


def a_trip(client: TestClient, start: int = -2, end: int = 4) -> str:
    ready(client, "viktoria@example.com")
    res = client.post(
        "/trips",
        json={
            "title": "Japan Trip",
            "destination": "JP",
            "start_date": iso(start),
            "end_date": iso(end),
        },
    )
    assert res.status_code == 201, res.text
    return str(res.json()["id"])


# ---------------- documents ----------------


def test_documents_upload_list_rename_download_delete(
    client: TestClient, storage: LocalStorage
) -> None:
    trip = a_trip(client)
    res = client.post(
        f"/trips/{trip}/documents",
        files={"file": ("Passport_Viktoria.pdf", PDF, "application/pdf")},
    )
    assert res.status_code == 201, res.text
    doc = res.json()
    # the title starts as the file name; the group as "other" until the dialog picks one
    assert (doc["title"], doc["category"], doc["file_type"]) == (
        "Passport Viktoria",
        "other",
        "pdf",
    )

    res = client.patch(
        f"/trips/{trip}/documents/{doc['id']}",
        json={"title": "Passport – Viktoria", "category": "identity", "subtitle": "Expires 2030"},
    )
    assert res.json()["category"] == "identity"
    # the details line can be cleared
    cleared = client.patch(f"/trips/{trip}/documents/{doc['id']}", json={"subtitle": None})
    assert cleared.status_code == 200, cleared.text
    assert cleared.json()["subtitle"] is None
    assert [d["title"] for d in client.get(f"/trips/{trip}/documents").json()] == [
        "Passport – Viktoria"
    ]

    file = client.get(doc["url"] + "?download=true")
    assert file.status_code == 200
    assert file.content == PDF
    assert file.headers["content-type"] == "application/pdf"
    assert "attachment" in file.headers["content-disposition"]

    assert client.delete(f"/trips/{trip}/documents/{doc['id']}").status_code == 204
    assert client.get(f"/trips/{trip}/documents").json() == []
    # the file went too (the folder keeps only its encryption key)
    assert not any(p.is_file() and p.name != ".key" for p in storage.root.rglob("*"))


def test_documents_check_the_file_itself(client: TestClient) -> None:
    trip = a_trip(client)
    # a script named like a pdf is refused: the type comes from the bytes
    res = client.post(
        f"/trips/{trip}/documents",
        files={"file": ("ticket.pdf", b"<script>alert(1)</script>", "application/pdf")},
    )
    assert res.status_code == 415
    big = b"%PDF" + b"0" * (20 * 1024 * 1024)
    res = client.post(
        f"/trips/{trip}/documents", files={"file": ("big.pdf", big, "application/pdf")}
    )
    assert res.status_code == 413
    ok = client.post(f"/trips/{trip}/documents", files={"file": ("x.jpg", JPG, "image/jpeg")})
    assert ok.json()["file_type"] == "jpg"


def test_documents_are_the_owners_only(client: TestClient) -> None:
    trip = a_trip(client)
    doc = client.post(
        f"/trips/{trip}/documents", files={"file": ("p.pdf", PDF, "application/pdf")}
    ).json()
    other = TestClient(client.app)
    ready(other, "mei@example.com")
    assert other.get(f"/trips/{trip}/documents").status_code == 404
    assert other.get(doc["url"]).status_code == 404
    assert other.delete(f"/trips/{trip}/documents/{doc['id']}").status_code == 404
    assert (
        other.patch(f"/trips/{trip}/documents/{doc['id']}", json={"title": "Mine now"}).status_code
        == 404
    )


def test_companions_dont_see_the_owners_documents(client: TestClient) -> None:
    """A passport scan is its owner's: being on the trip, even as an editor, isn't enough."""
    trip = a_trip(client)
    doc = client.post(
        f"/trips/{trip}/documents", files={"file": ("passport.pdf", PDF, "application/pdf")}
    ).json()
    ann = TestClient(client.app)
    ready(ann, "ann@example.com")
    res = client.post(f"/trips/{trip}/invites", json={"email": "ann@example.com", "role": "editor"})
    assert res.status_code == 201, res.text
    token = re.search(r"/invite/([\w-]+)", last_mail("ann@example.com").body)
    assert token
    assert ann.post(f"/invites/{token.group(1)}/accept").status_code == 200
    assert ann.get(f"/trips/{trip}").status_code == 200  # on the trip
    assert ann.get(f"/trips/{trip}/documents").status_code == 404
    assert ann.get(doc["url"]).status_code == 404
    assert ann.patch(f"/trips/{trip}/documents/{doc['id']}", json={"title": "x"}).status_code == 404
    assert ann.delete(f"/trips/{trip}/documents/{doc['id']}").status_code == 404


def test_documents_are_never_cached(client: TestClient) -> None:
    """Nothing of a passport scan stays in the browser's cache after logging out."""
    trip = a_trip(client)
    doc = client.post(
        f"/trips/{trip}/documents", files={"file": ("p.pdf", PDF, "application/pdf")}
    ).json()
    for url in (doc["url"], doc["url"] + "?download=true"):
        res = client.get(url)
        assert res.status_code == 200
        assert res.headers["cache-control"] == "no-store"
        assert res.headers["x-content-type-options"] == "nosniff"
        assert res.headers["referrer-policy"] == "no-referrer"


# ---------------- journal ----------------


def test_a_day_with_note_places_and_photos(client: TestClient) -> None:
    trip = a_trip(client)
    assert client.get(f"/trips/{trip}/journal").json() == []

    res = client.put(
        f"/trips/{trip}/journal/{iso(-1)}",
        json={
            "title": "  Old   Tokyo ",
            "note": "Senso-ji at 8, before the crowds.",
            "places": ["Senso-ji", " senso-ji ", "Ueno Park", ""],
        },
    )
    assert res.status_code == 200, res.text
    day = res.json()
    assert day["title"] == "Old Tokyo"
    assert day["places"] == ["Senso-ji", "Ueno Park"]  # trimmed, each once

    photo = client.post(
        f"/trips/{trip}/journal/{iso(-1)}/photos", files={"file": ("a.png", PNG, "image/png")}
    )
    assert photo.status_code == 201, photo.text
    url = photo.json()["url"]
    served = client.get(url)
    # the same picture, saved again by the server (nothing but the pixels)
    assert served.content.startswith(b"\x89PNG") and served.content != b""
    days = client.get(f"/trips/{trip}/journal").json()
    assert [(d["day"], len(d["photos"])) for d in days] == [(iso(-1), 1)]

    # places may stay empty: the day still saves
    res = client.put(f"/trips/{trip}/journal/{iso(0)}", json={"note": "Rain all day."})
    assert res.status_code == 200 and res.json()["places"] == []

    assert client.delete(f"/trips/{trip}/journal/photos/{photo.json()['id']}").status_code == 204
    assert client.get(url).status_code == 404


def test_days_ahead_and_outside_the_trip_are_closed(client: TestClient) -> None:
    trip = a_trip(client)
    res = client.put(f"/trips/{trip}/journal/{iso(3)}", json={"note": "too early"})
    assert res.status_code == 409
    assert res.json()["type"] == "day_not_open"
    res = client.put(f"/trips/{trip}/journal/{iso(-10)}", json={"note": "before the trip"})
    assert res.status_code == 404
    res = client.post(
        f"/trips/{trip}/journal/{iso(3)}/photos", files={"file": ("a.jpg", JPG, "image/jpeg")}
    )
    assert res.status_code == 409
    # photos only: a pdf isn't a photo
    res = client.post(
        f"/trips/{trip}/journal/{iso(0)}/photos", files={"file": ("a.pdf", PDF, "application/pdf")}
    )
    assert res.status_code == 415
    # JPEG and PNG only
    webp = b"RIFF\x24\x00\x00\x00WEBPVP8 " + b"0" * 32
    res = client.post(
        f"/trips/{trip}/journal/{iso(0)}/photos", files={"file": ("a.webp", webp, "image/webp")}
    )
    assert res.status_code == 415


def test_a_day_saves_without_a_title(client: TestClient) -> None:
    trip = a_trip(client)
    for title in (None, "", "   "):
        res = client.put(f"/trips/{trip}/journal/{iso(0)}", json={"title": title, "note": "ok"})
        assert res.status_code == 200, res.text
        assert res.json()["title"] is None
    res = client.put(f"/trips/{trip}/journal/{iso(0)}", json={"title": "x" * 121})
    assert res.status_code == 422


def test_real_sized_files_upload(client: TestClient) -> None:
    """Phone photos and scans are a few MB: well over the 1 MB other requests get."""
    trip = a_trip(client)
    big = JPG + b"0" * (3 * 1024 * 1024)
    res = client.post(f"/trips/{trip}/documents", files={"file": ("scan.jpg", big, "image/jpeg")})
    assert res.status_code == 201, res.text
    res = client.post(
        f"/trips/{trip}/journal/{iso(0)}/photos", files={"file": ("a.jpg", big, "image/jpeg")}
    )
    assert res.status_code == 201, res.text
    huge = JPG + b"0" * (21 * 1024 * 1024)
    res = client.post(f"/trips/{trip}/documents", files={"file": ("x.jpg", huge, "image/jpeg")})
    assert res.status_code == 413
    assert res.json()["type"] == "file_too_big"
    # everything else keeps the small limit
    res = client.put(f"/trips/{trip}/journal/{iso(0)}", json={"note": "x" * 1_100_000})
    assert res.status_code == 413
