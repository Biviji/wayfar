"""Uploads are checked, cleaned, encrypted, scanned, limited and served safely."""

import io
import os
import socket
import threading
from collections.abc import Iterator
from datetime import date, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.core import uploads
from app.core.config import get_settings
from app.core.storage import MAGIC, LocalStorage, get_storage
from app.main import create_app

from . import files
from .test_trips import ready


def iso(offset: int) -> str:
    return (date.today() + timedelta(days=offset)).isoformat()


@pytest.fixture
def storage(tmp_path: Path) -> LocalStorage:
    return LocalStorage(tmp_path, os.urandom(32))


@pytest.fixture
def client(storage: LocalStorage) -> Iterator[TestClient]:
    uploads._recent.clear()
    app = create_app()
    app.dependency_overrides[get_storage] = lambda: storage
    yield TestClient(app)


def a_trip(client: TestClient, email: str = "viktoria@example.com") -> str:
    ready(client, email)
    res = client.post(
        "/trips",
        json={"title": "Japan", "destination": "JP", "start_date": iso(-2), "end_date": iso(3)},
    )
    return str(res.json()["id"])


def add_photo(client: TestClient, trip: str, data: bytes, name: str = "a.jpg") -> object:
    return client.post(
        f"/trips/{trip}/journal/{iso(0)}/photos", files={"file": (name, data, "image/jpeg")}
    )


def add_doc(client: TestClient, trip: str, data: bytes, name: str = "doc.pdf") -> object:
    return client.post(f"/trips/{trip}/documents", files={"file": (name, data, "application/pdf")})


# ---------------- what's inside the file ----------------


def test_photos_lose_their_metadata_and_stand_upright(client: TestClient) -> None:
    trip = a_trip(client)
    # taken sideways: 40 × 80 stored, "rotate 90°" in EXIF, with the GPS position
    res = add_photo(client, trip, files.jpg(80, 40, gps=True, orientation=6))
    assert res.status_code == 201, res.text
    served = Image.open(io.BytesIO(client.get(res.json()["url"]).content))
    assert served.size == (40, 80)  # turned the right way
    exif = served.getexif()
    assert files.GPS_IFD not in exif and len(exif) == 0  # no location, no camera, nothing


def test_fakes_and_disguised_files_are_refused(client: TestClient) -> None:
    trip = a_trip(client)
    fake_jpg = b"\xff\xd8\xff\xe0" + b"0" * 64  # starts like a JPEG, isn't one
    assert add_photo(client, trip, fake_jpg).json()["type"] == "file_unreadable"
    page = b"\xff\xd8\xff<html><script>alert(1)</script></html>"
    assert add_photo(client, trip, page).status_code == 415
    # a PNG named .jpg is judged by its bytes: fine, kept as a PNG
    res = add_photo(client, trip, files.png(), name="x.jpg")
    assert res.status_code == 201 and client.get(res.json()["url"]).content.startswith(b"\x89PNG")
    # a PDF as a journal photo
    assert add_photo(client, trip, files.pdf()).json()["type"] == "file_type"


def test_images_with_too_many_pixels_are_refused(client: TestClient) -> None:
    trip = a_trip(client)
    out = io.BytesIO()
    Image.new("1", (10_000, 6_000)).save(out, "PNG")  # 60 megapixels in a tiny file
    assert len(out.getvalue()) < 1_000_000
    res = add_photo(client, trip, out.getvalue(), "bomb.png")
    assert res.status_code == 413 and res.json()["type"] == "image_too_big"


def test_pdfs_with_active_content_are_refused(client: TestClient) -> None:
    trip = a_trip(client)
    assert add_doc(client, trip, files.pdf()).status_code == 201
    assert add_doc(client, trip, files.pdf(javascript=True)).json()["type"] == "pdf_active_content"
    assert add_doc(client, trip, files.pdf_with_launch()).json()["type"] == "pdf_active_content"
    assert add_doc(client, trip, files.pdf(password="x")).json()["type"] == "pdf_protected"
    broken = b"%PDF-1.7\n" + b"garbage" * 50
    assert add_doc(client, trip, broken).json()["type"] == "file_unreadable"


# ---------------- how it's kept and served ----------------


def test_files_are_encrypted_and_kept_under_their_owner(
    client: TestClient, storage: LocalStorage
) -> None:
    trip = a_trip(client)
    pdf = files.pdf()
    res = add_doc(client, trip, pdf)
    stored = [p for p in storage.root.rglob("*.pdf")]
    assert len(stored) == 1
    assert stored[0].relative_to(storage.root).parts[0] == "users"
    raw = stored[0].read_bytes()
    assert raw.startswith(MAGIC) and pdf not in raw and b"%PDF" not in raw
    assert client.get(res.json()["url"]).content == pdf  # comes back as it was


def test_files_are_served_safely(client: TestClient) -> None:
    trip = a_trip(client)
    doc = add_doc(client, trip, files.pdf(), name='evil"\r\nSet-Cookie: x=1.pdf').json()
    res = client.get(f"{doc['url']}?download=true")
    assert res.headers["x-content-type-options"] == "nosniff"
    assert res.headers["cross-origin-resource-policy"] == "same-origin"
    assert "set-cookie" not in res.headers
    disposition = res.headers["content-disposition"]
    assert disposition.startswith("attachment;") and "\r" not in disposition
    photo = add_photo(client, trip, files.jpg()).json()
    csp = client.get(photo["url"]).headers["content-security-policy"]
    assert "sandbox" in csp and "default-src 'none'" in csp


def test_other_travellers_never_get_the_file(client: TestClient, storage: LocalStorage) -> None:
    trip = a_trip(client)
    doc = add_doc(client, trip, files.pdf()).json()
    other = TestClient(create_app())
    other.app.dependency_overrides[get_storage] = lambda: storage  # type: ignore[attr-defined]
    ready(other, "mei@example.com")
    assert other.get(doc["url"]).status_code == 404
    assert other.delete(f"/trips/{trip}/documents/{doc['id']}").status_code == 404
    assert add_doc(other, trip, files.pdf()).status_code == 404


def test_deleting_a_trip_or_account_removes_its_files(
    client: TestClient, storage: LocalStorage
) -> None:
    trip = a_trip(client)
    add_doc(client, trip, files.pdf())
    add_photo(client, trip, files.jpg())
    stored = lambda: [p for p in storage.root.rglob("*") if p.is_file()]  # noqa: E731
    assert len(stored()) == 2
    assert client.delete(f"/trips/{trip}").status_code == 204
    assert stored() == []

    second = client.post(
        "/trips",
        json={"title": "Peru", "destination": "PE", "start_date": iso(-1), "end_date": iso(2)},
    ).json()["id"]
    add_doc(client, second, files.pdf())
    assert len(stored()) == 1
    res = client.request("DELETE", "/account", json={"password": "travel2026"})
    assert res.status_code == 204, res.text
    assert stored() == []


# ---------------- how much and from where ----------------


def test_request_bodies_are_capped_even_without_a_length(client: TestClient) -> None:
    trip = a_trip(client)

    def chunks() -> Iterator[bytes]:  # streamed: no Content-Length header
        for _ in range(40):
            yield b" " * 64 * 1024

    res = client.put(
        f"/trips/{trip}/journal/{iso(0)}",
        content=chunks(),
        headers={"Content-Type": "application/json"},
    )
    assert res.status_code == 413


def test_uploads_are_rate_limited(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    trip = a_trip(client)
    monkeypatch.setattr(uploads, "RATE_WINDOWS", ((60, 2),))
    assert add_doc(client, trip, files.pdf()).status_code == 201
    assert add_doc(client, trip, files.pdf()).status_code == 201
    res = add_doc(client, trip, files.pdf())
    assert res.status_code == 429 and res.json()["type"] == "too_many_uploads"


def test_requests_from_other_sites_are_refused(client: TestClient) -> None:
    trip = a_trip(client)
    evil = {"Origin": "https://evil.example"}
    assert add_doc_with(client, trip, evil).status_code == 403
    assert add_doc_with(client, trip, {"Sec-Fetch-Site": "cross-site"}).status_code == 403
    ours = {"Origin": get_settings().frontend_url, "Sec-Fetch-Site": "same-origin"}
    assert add_doc_with(client, trip, ours).status_code == 201


def add_doc_with(client: TestClient, trip: str, headers: dict[str, str]) -> object:
    return client.post(
        f"/trips/{trip}/documents",
        files={"file": ("d.pdf", files.pdf(), "application/pdf")},
        headers=headers,
    )


# ---------------- antivirus ----------------


def fake_clamd(answer: bytes) -> tuple[int, threading.Thread]:
    """A clamd that reads one INSTREAM and gives `answer`."""
    server = socket.socket()
    server.bind(("127.0.0.1", 0))
    server.listen(1)

    def run() -> None:
        conn, _ = server.accept()
        with conn:
            buf = b""
            while not buf.endswith(b"\0\0\0\0"):
                part = conn.recv(65536)
                if not part:
                    break
                buf += part
            conn.sendall(answer)
        server.close()

    thread = threading.Thread(target=run, daemon=True)
    thread.start()
    return server.getsockname()[1], thread


def test_infected_files_are_refused(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    trip = a_trip(client)
    settings = get_settings()
    monkeypatch.setattr(settings, "clamav_host", "127.0.0.1")

    port, _ = fake_clamd(b"stream: Eicar-Test-Signature FOUND\0")
    monkeypatch.setattr(settings, "clamav_port", port)
    res = add_doc(client, trip, files.pdf())
    assert res.status_code == 422 and res.json()["type"] == "file_infected"

    port, _ = fake_clamd(b"stream: OK\0")
    monkeypatch.setattr(settings, "clamav_port", port)
    assert add_doc(client, trip, files.pdf()).status_code == 201


def test_no_scanner_means_no_upload(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    trip = a_trip(client)
    settings = get_settings()
    # configured but down: fail closed
    monkeypatch.setattr(settings, "clamav_host", "127.0.0.1")
    monkeypatch.setattr(settings, "clamav_port", 1)
    assert add_doc(client, trip, files.pdf()).json()["type"] == "scanner_unavailable"
    # production without one at all: refused too
    monkeypatch.setattr(settings, "clamav_host", None)
    monkeypatch.setattr(settings, "env", "prod")
    assert add_doc(client, trip, files.pdf()).status_code == 503
