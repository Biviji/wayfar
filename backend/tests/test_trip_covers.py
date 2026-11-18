"""Trip cover photos: the owner's own picture instead of the destination's, seen by whoever
may see the trip."""

import io
import os
from collections.abc import Iterator
from datetime import date, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.core import uploads
from app.core.storage import LocalStorage, get_storage
from app.main import create_app

from . import files
from .conftest import register_verified


@pytest.fixture
def storage(tmp_path: Path) -> LocalStorage:
    return LocalStorage(tmp_path, os.urandom(32))


def browser(storage: LocalStorage, email: str) -> TestClient:
    app = create_app()
    app.dependency_overrides[get_storage] = lambda: storage
    client = TestClient(app)
    register_verified(client, email)
    return client


@pytest.fixture
def pair(storage: LocalStorage) -> Iterator[tuple[TestClient, TestClient]]:
    uploads._recent.clear()
    yield browser(storage, "viktoria@example.com"), browser(storage, "mei@example.com")


def trip(client: TestClient, visibility: str) -> str:
    start = date.today() + timedelta(days=10)
    res = client.post(
        "/trips",
        json={
            "title": "Japan",
            "destination": "JP",
            "start_date": start.isoformat(),
            "end_date": (start + timedelta(days=4)).isoformat(),
            "visibility": visibility,
        },
    )
    return str(res.json()["id"])


def put(client: TestClient, trip_id: str, data: bytes) -> object:
    return client.put(f"/trips/{trip_id}/cover", files={"file": ("c.jpg", data, "image/jpeg")})


def test_cover_is_resized_shown_and_removed(pair: tuple[TestClient, TestClient]) -> None:
    viktoria, mei = pair
    trip_id = trip(viktoria, "public")
    res = put(viktoria, trip_id, files.jpg(2400, 1200))
    assert res.status_code == 200, res.text  # type: ignore[attr-defined]
    url = res.json()["cover_url"]  # type: ignore[attr-defined]
    assert url.startswith(f"/trips/{trip_id}/cover?v=")
    image = Image.open(io.BytesIO(viktoria.get(url).content))
    assert image.size == (1920, 960)
    # someone else sees a public trip's cover
    assert mei.get(url).status_code == 200

    removed = viktoria.delete(f"/trips/{trip_id}/cover").json()
    assert removed["cover_url"] is None
    assert viktoria.get(url).status_code == 404


def test_private_covers_and_other_peoples_trips(pair: tuple[TestClient, TestClient]) -> None:
    viktoria, mei = pair
    trip_id = trip(viktoria, "private")
    url = put(viktoria, trip_id, files.jpg()).json()["cover_url"]  # type: ignore[attr-defined]
    assert mei.get(url).status_code == 404
    # only the owner changes it
    assert put(mei, trip_id, files.jpg()).status_code == 404  # type: ignore[attr-defined]
    assert mei.delete(f"/trips/{trip_id}/cover").status_code == 404
    # images only
    bad = put(viktoria, trip_id, files.pdf())
    assert bad.status_code == 415  # type: ignore[attr-defined]
