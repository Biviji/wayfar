"""The S3 backend (production) keeps files exactly like the local one, against a fake S3."""

import base64
import os
from collections.abc import Iterator

import boto3
import pytest
from moto import mock_aws

from app.core import storage
from app.core.config import get_settings
from app.core.storage import S3Storage, folder

BUCKET = "wayfar-test"


@pytest.fixture
def s3() -> Iterator[S3Storage]:
    with mock_aws():
        client = boto3.client("s3", region_name="us-east-1")
        client.create_bucket(Bucket=BUCKET)
        yield S3Storage(client, BUCKET, os.urandom(32))


def test_files_round_trip_encrypted(s3: S3Storage) -> None:
    key = s3.save(folder("u1", "t1", "documents"), b"%PDF-1.7 passport", "pdf")
    assert key.startswith("users/u1/trips/t1/documents/") and key.endswith(".pdf")
    assert s3.read(key) == b"%PDF-1.7 passport"
    # the bucket only ever holds ciphertext
    raw = s3.client.get_object(Bucket=BUCKET, Key=key)["Body"].read()
    assert raw.startswith(storage.MAGIC) and b"passport" not in raw

    s3.delete(key)
    assert s3.read(key) is None
    s3.delete(key)  # deleting twice is fine


def test_a_folder_goes_with_everything_in_it(s3: S3Storage) -> None:
    mine = [s3.save(folder("u1", "t1", "journal"), b"x", "jpg") for _ in range(3)]
    other_trip = s3.save(folder("u1", "t10", "journal"), b"y", "jpg")
    s3.delete_folder("users/u1/trips/t1")
    assert all(s3.read(k) is None for k in mine)
    assert s3.read(other_trip) == b"y"  # "t1" is not a prefix match for "t10"


def test_keys_cannot_escape(s3: S3Storage) -> None:
    for bad in ("../x.pdf", "/etc/passwd", "users//x", "users/./x", "a\\b"):
        with pytest.raises(ValueError):
            s3.read(bad)


def test_settings_pick_the_backend(monkeypatch: pytest.MonkeyPatch) -> None:
    key = base64.b64encode(os.urandom(32)).decode()
    for name, value in {
        "STORAGE_BACKEND": "s3",
        "S3_BUCKET": BUCKET,
        "UPLOAD_KEY": key,
        "S3_ACCESS_KEY": "test",
        "S3_SECRET_KEY": "test",
    }.items():
        monkeypatch.setenv(name, value)
    get_settings.cache_clear()
    storage._storage.cache_clear()
    try:
        assert isinstance(storage.get_storage(), S3Storage)
        monkeypatch.delenv("S3_BUCKET")
        get_settings.cache_clear()
        storage._storage.cache_clear()
        with pytest.raises(RuntimeError, match="S3_BUCKET"):
            storage.get_storage()
    finally:
        get_settings.cache_clear()
        storage._storage.cache_clear()


def test_production_never_keeps_uploads_on_local_disk(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.main import create_app

    settings = get_settings()
    monkeypatch.setattr(settings, "env", "prod")
    monkeypatch.setattr(settings, "upload_key", base64.b64encode(os.urandom(32)).decode())
    monkeypatch.setattr(settings, "clamav_host", "clamav")
    monkeypatch.setattr(settings, "storage_backend", "local")
    with pytest.raises(RuntimeError, match="STORAGE_BACKEND=s3"):
        create_app()
