"""Changing UPLOAD_KEY: old files stay readable, get re-encrypted, and a missing key is clear."""

import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from fastapi.testclient import TestClient

from app.core.storage import MAGIC, MAGIC_V1, LocalStorage, UnknownKeyError, get_storage, key_id
from app.main import create_app
from scripts import rotate_upload_key

from . import files
from .test_documents_journal import a_trip

OLD = os.urandom(32)
NEW = os.urandom(32)
WHERE = "users/u1/trips/t1/documents"


def test_new_files_name_their_key(tmp_path: Path) -> None:
    storage = LocalStorage(tmp_path, OLD)
    key = storage.save(WHERE, b"passport", "pdf")
    raw = (tmp_path / key).read_bytes()
    assert raw.startswith(MAGIC + key_id(OLD))
    assert b"passport" not in raw
    assert storage.read(key) == b"passport"


def test_old_key_still_reads_until_files_are_re_encrypted(tmp_path: Path) -> None:
    key = LocalStorage(tmp_path, OLD).save(WHERE, b"passport", "pdf")

    # the key changed, the old one is kept for reading
    rotating = LocalStorage(tmp_path, NEW, [OLD])
    assert rotating.read(key) == b"passport"
    assert rotating.reencrypt(key) is True
    assert rotating.reencrypt(key) is False  # already under the new key
    assert (tmp_path / key).read_bytes().startswith(MAGIC + key_id(NEW))

    # the old key can go now
    assert LocalStorage(tmp_path, NEW).read(key) == b"passport"


def test_files_from_before_key_ids_are_read_and_upgraded(tmp_path: Path) -> None:
    key = f"{WHERE}/old.pdf"
    nonce = os.urandom(12)
    path = tmp_path / key
    path.parent.mkdir(parents=True)
    path.write_bytes(MAGIC_V1 + nonce + AESGCM(OLD).encrypt(nonce, b"visa", key.encode()))

    storage = LocalStorage(tmp_path, NEW, [OLD])
    assert storage.read(key) == b"visa"
    assert storage.reencrypt(key) is True
    assert LocalStorage(tmp_path, NEW).read(key) == b"visa"


def test_a_missing_key_is_reported_not_guessed(tmp_path: Path) -> None:
    key = LocalStorage(tmp_path, OLD).save(WHERE, b"passport", "pdf")
    with pytest.raises(UnknownKeyError):
        LocalStorage(tmp_path, NEW).read(key)
    assert LocalStorage(tmp_path, NEW).reencrypt(f"{WHERE}/gone.pdf") is False


# ---------------- through the API and the script ----------------


@pytest.fixture
def root(tmp_path: Path) -> Path:
    return tmp_path


@pytest.fixture
def client(root: Path) -> Iterator[TestClient]:
    app = create_app()
    app.dependency_overrides[get_storage] = lambda: LocalStorage(root, OLD)
    yield TestClient(app)


def test_rotation_end_to_end(
    client: TestClient, root: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    trip = a_trip(client)
    doc = client.post(
        f"/trips/{trip}/documents", files={"file": ("p.pdf", files.pdf(), "application/pdf")}
    ).json()

    # the key was changed without keeping the old one: a clear error, not a crash
    client.app.dependency_overrides[get_storage] = lambda: LocalStorage(root, NEW)  # type: ignore[attr-defined]
    res = client.get(doc["url"])
    assert res.status_code == 503
    assert res.json()["type"].endswith("file_unavailable")

    # with the old key kept for reading, the script moves everything to the new one
    rotating = LocalStorage(root, NEW, [OLD])
    monkeypatch.setattr(rotate_upload_key, "get_storage", lambda: rotating)
    assert rotate_upload_key.main() == 0

    # and the old key isn't needed any more
    assert client.get(doc["url"]).status_code == 200
