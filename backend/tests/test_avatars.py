"""Profile photos: checked, squared, stored encrypted, shown to logged-in travellers."""

import io
import os
from collections.abc import Iterator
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
    viktoria = browser(storage, "viktoria@example.com")
    viktoria.patch("/people/me", json={"username": "viktoria"})
    yield viktoria, browser(storage, "mei@example.com")


def put(client: TestClient, data: bytes, name: str = "me.jpg") -> object:
    return client.put("/people/me/avatar", files={"file": (name, data, "image/jpeg")})


def test_a_photo_is_squared_cleaned_and_shown(pair: tuple[TestClient, TestClient]) -> None:
    viktoria, mei = pair
    assert viktoria.get("/people/me").json()["avatar_url"] is None
    res = put(viktoria, files.jpg(800, 500, gps=True))
    assert res.status_code == 200, res.text
    url = res.json()["avatar_url"]
    assert url.startswith("/people/viktoria/avatar?v=")

    # others see it on the profile, in lists and can load it
    assert mei.get("/people/viktoria").json()["avatar_url"] == url
    image = Image.open(io.BytesIO(mei.get(url).content))
    assert image.format == "JPEG" and image.size == (400, 400)
    assert len(image.getexif()) == 0  # no location left in it
    mei.put("/people/viktoria/follow")
    following = mei.get("/people/me").json()["username"]
    row = mei.get(f"/people/{following}/following").json()["items"][0]
    assert row["avatar_url"] == url


def test_replacing_and_removing(pair: tuple[TestClient, TestClient], storage: LocalStorage) -> None:
    viktoria, mei = pair
    first = put(viktoria, files.png(300, 300), "a.png").json()["avatar_url"]
    second = put(viktoria, files.jpg()).json()["avatar_url"]
    assert second != first  # a new version, never a stale cache
    photos = [p for p in storage.root.rglob("*.jpg")]
    assert len(photos) == 1  # the old one is gone
    assert viktoria.delete("/people/me/avatar").json()["avatar_url"] is None
    assert mei.get(second).status_code == 404
    assert [p for p in storage.root.rglob("*.jpg")] == []


def test_only_real_small_images(pair: tuple[TestClient, TestClient]) -> None:
    viktoria, _ = pair
    assert put(viktoria, files.pdf(), "a.pdf").json()["type"] == "file_type"
    assert put(viktoria, b"\xff\xd8\xff" + b"0" * 64).json()["type"] == "file_unreadable"
    big = files.jpg() + b"0" * (6 * 1024 * 1024)
    res = put(viktoria, big)
    assert res.status_code == 413
