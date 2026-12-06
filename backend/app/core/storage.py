"""Uploaded files (trip documents, journal photos): kept by key, outside the database.

- Keys are made here, never from a file's name: `users/<owner>/trips/<trip>/<kind>/<random>.<ext>`
  (so a trip's or an account's files can be removed together), and a key can't point outside
  the storage folder.
- Files are encrypted at rest with AES-256-GCM; the storage key is bound to the file (as
  associated data), so an encrypted file can't be swapped for another one.
- Each file names the encryption key it was made with (a short key id), so UPLOAD_KEY can be
  changed: the previous keys go in UPLOAD_KEYS_OLD (read only) until
  `scripts/rotate_upload_key.py` has re-encrypted every file with the new one.
- Files are served only through the API, after the module has checked who is asking (see
  `file_response` for the headers).

Where the encrypted bytes are kept is the only thing that changes between machines:
STORAGE_BACKEND=local keeps them under UPLOAD_DIR (backend/uploads, not in git) for development;
STORAGE_BACKEND=s3 keeps them in a private bucket of any S3-compatible store (MinIO, Cloudflare R2,
AWS S3), which production uses so files survive redeploys and can be backed up.
"""

import base64
import hashlib
import logging
import os
import secrets
import shutil
from abc import ABC, abstractmethod
from collections.abc import Sequence
from functools import lru_cache
from pathlib import Path
from typing import TYPE_CHECKING
from urllib.parse import quote

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from fastapi.responses import Response

from app.core.config import Settings, get_settings

if TYPE_CHECKING:
    from mypy_boto3_s3 import S3Client
    from mypy_boto3_s3.type_defs import ObjectIdentifierTypeDef

CONTENT_TYPES = {
    "pdf": "application/pdf",
    "jpg": "image/jpeg",
    "png": "image/png",
    "webp": "image/webp",  # older journal photos only; new uploads are JPEG or PNG
}
# an encrypted file starts with one of these:
MAGIC = b"WFE2"  # then the 8-byte id of its encryption key, then a 12-byte nonce
MAGIC_V1 = b"WFE1"  # older files: no key id, just the 12-byte nonce
KEY_ID_BYTES = 8

log = logging.getLogger("wayfar.storage")


class UnknownKeyError(Exception):
    """A stored file was encrypted with a key that isn't configured (UPLOAD_KEY or
    UPLOAD_KEYS_OLD): the key was changed without keeping the previous one."""


def key_id(key: bytes) -> bytes:
    """A short, non-secret name for an encryption key (stored in front of each file)."""
    return hashlib.sha256(b"wayfar-upload-key:" + key).digest()[:KEY_ID_BYTES]


def folder(owner_id: str, trip_id: str, kind: str) -> str:
    """Where a trip's files of one kind go ("documents", "journal")."""
    return f"users/{owner_id}/trips/{trip_id}/{kind}"


def trip_folders(owner_id: str, trip_id: str) -> list[str]:
    """All of a trip's files (and where they were kept before files moved under owners)."""
    return [f"users/{owner_id}/trips/{trip_id}", f"documents/{trip_id}", f"journal/{trip_id}"]


def user_folder(owner_id: str) -> str:
    return f"users/{owner_id}"


class Storage(ABC):
    """Files by key, encrypted before they leave the app. Subclasses only keep the bytes."""

    def __init__(self, key: bytes, old_keys: Sequence[bytes] = ()) -> None:
        self._id = key_id(key)
        self._aes = AESGCM(key)
        # every key that can still read files, by id: the current one first
        self._ring = {self._id: self._aes}
        for old in old_keys:
            self._ring.setdefault(key_id(old), AESGCM(old))

    @staticmethod
    def _check(key: str) -> str:
        """Keys are made here, but never trust one: no absolute paths and no `..`."""
        parts = key.split("/")
        if key.startswith("/") or "\\" in key or any(p in ("", ".", "..") for p in parts):
            raise ValueError("bad key")
        return key

    def save(self, where: str, data: bytes, kind: str) -> str:
        key = self._check(f"{where}/{secrets.token_hex(16)}.{kind}")
        self._put(key, self._seal(key, data))
        return key

    def _seal(self, key: str, data: bytes) -> bytes:
        nonce = os.urandom(12)
        return MAGIC + self._id + nonce + self._aes.encrypt(nonce, data, key.encode())

    def _open(self, key: str, raw: bytes) -> bytes:
        if raw.startswith(MAGIC):
            kid = raw[4 : 4 + KEY_ID_BYTES]
            aes = self._ring.get(kid)
            if aes is None:
                log.error("stored file %s needs an encryption key that isn't configured", key)
                raise UnknownKeyError(key)
            nonce, body = raw[4 + KEY_ID_BYTES : 16 + KEY_ID_BYTES], raw[16 + KEY_ID_BYTES :]
            return aes.decrypt(nonce, body, key.encode())
        if raw.startswith(MAGIC_V1):
            # no key id: try each key, the current one first
            nonce, body = raw[4:16], raw[16:]
            for aes in self._ring.values():
                try:
                    return aes.decrypt(nonce, body, key.encode())
                except InvalidTag:
                    continue
            log.error("stored file %s needs an encryption key that isn't configured", key)
            raise UnknownKeyError(key)
        return raw  # kept before encryption was added

    def read(self, key: str) -> bytes | None:
        """The file's bytes, or None if it's gone."""
        raw = self._get(self._check(key))
        if raw is None:
            return None
        return self._open(key, raw)

    def reencrypt(self, key: str) -> bool:
        """Encrypts a stored file again with the current key, if it isn't already (key
        rotation). True if it was rewritten; False if it was current or is gone."""
        raw = self._get(self._check(key))
        if raw is None or raw.startswith(MAGIC + self._id):
            return False
        self._put(key, self._seal(key, self._open(key, raw)))
        return True

    def delete(self, key: str) -> None:
        self._delete(self._check(key))

    def delete_folder(self, where: str) -> None:
        """Everything under a folder (a trip's or an account's files)."""
        self._delete_prefix(self._check(where))

    @abstractmethod
    def _put(self, key: str, raw: bytes) -> None: ...

    @abstractmethod
    def _get(self, key: str) -> bytes | None: ...

    @abstractmethod
    def _delete(self, key: str) -> None: ...

    @abstractmethod
    def _delete_prefix(self, where: str) -> None: ...


class LocalStorage(Storage):
    """Files in a folder on this machine (development and tests)."""

    def __init__(
        self, root: Path, key: bytes | None = None, old_keys: Sequence[bytes] = ()
    ) -> None:
        super().__init__(key or _dev_key(root), old_keys)
        self.root = root

    def _path(self, key: str) -> Path:
        path = (self.root / key).resolve()
        if self.root.resolve() not in path.parents:
            raise ValueError("bad key")
        return path

    def _put(self, key: str, raw: bytes) -> None:
        path = self._path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(raw)

    def _get(self, key: str) -> bytes | None:
        path = self._path(key)
        return path.read_bytes() if path.is_file() else None

    def _delete(self, key: str) -> None:
        self._path(key).unlink(missing_ok=True)

    def _delete_prefix(self, where: str) -> None:
        path = self._path(where)
        if path.is_dir():
            shutil.rmtree(path, ignore_errors=True)


class S3Storage(Storage):
    """Files in a private bucket of an S3-compatible store (production)."""

    def __init__(
        self, client: "S3Client", bucket: str, key: bytes, old_keys: Sequence[bytes] = ()
    ) -> None:
        super().__init__(key, old_keys)
        self.client = client
        self.bucket = bucket

    def _put(self, key: str, raw: bytes) -> None:
        # already encrypted: the store only ever sees opaque bytes
        self.client.put_object(
            Bucket=self.bucket, Key=key, Body=raw, ContentType="application/octet-stream"
        )

    def _get(self, key: str) -> bytes | None:
        try:
            res = self.client.get_object(Bucket=self.bucket, Key=key)
        except self.client.exceptions.NoSuchKey:
            return None
        return res["Body"].read()

    def _delete(self, key: str) -> None:
        self.client.delete_object(Bucket=self.bucket, Key=key)

    def _delete_prefix(self, where: str) -> None:
        pages = self.client.get_paginator("list_objects_v2").paginate(
            Bucket=self.bucket, Prefix=f"{where}/"
        )
        for page in pages:
            keys: list[ObjectIdentifierTypeDef] = [
                {"Key": o["Key"]} for o in page.get("Contents", []) if "Key" in o
            ]
            if keys:  # a page lists at most 1000 keys, as many as one delete takes
                self.client.delete_objects(
                    Bucket=self.bucket, Delete={"Objects": keys, "Quiet": True}
                )


def _dev_key(root: Path) -> bytes:
    """A machine-local key for development and tests, made once."""
    if get_settings().env == "prod":
        raise RuntimeError("UPLOAD_KEY must be set in production")
    root.mkdir(parents=True, exist_ok=True)
    file = root / ".key"
    if not file.is_file():
        file.write_bytes(os.urandom(32))
        file.chmod(0o600)
    return file.read_bytes()


def _s3(settings: Settings) -> S3Storage:
    import boto3  # only production loads it
    from botocore.config import Config

    if not (settings.s3_bucket and settings.upload_key):
        raise RuntimeError("STORAGE_BACKEND=s3 needs S3_BUCKET and UPLOAD_KEY")
    client = boto3.client(
        "s3",
        endpoint_url=settings.s3_endpoint_url or None,
        region_name=settings.s3_region,
        aws_access_key_id=settings.s3_access_key,
        aws_secret_access_key=settings.s3_secret_key,
        # path-style addresses work with MinIO and R2 as well as AWS
        config=Config(s3={"addressing_style": "path"}, retries={"mode": "standard"}),
    )
    return S3Storage(
        client,
        settings.s3_bucket,
        base64.b64decode(settings.upload_key),
        old_keys(settings.upload_keys_old),
    )


def old_keys(value: str | None) -> list[bytes]:
    """UPLOAD_KEYS_OLD: previous keys, base64, separated by commas."""
    return [base64.b64decode(k.strip()) for k in (value or "").split(",") if k.strip()]


@lru_cache(maxsize=1)
def _storage(backend: str, root: str, key: str | None, old: str | None) -> Storage:
    if backend == "s3":
        return _s3(get_settings())
    return LocalStorage(Path(root), base64.b64decode(key) if key else None, old_keys(old))


def get_storage() -> Storage:
    settings = get_settings()
    return _storage(
        settings.storage_backend,
        str(settings.upload_dir),
        settings.upload_key,
        settings.upload_keys_old,
    )


def file_response(
    data: bytes,
    kind: str,
    *,
    filename: str | None = None,
    download: bool = False,
    sensitive: bool = False,
) -> Response:
    """A stored file, served so the browser treats it as exactly that file and nothing else:
    its real type (no sniffing), no scripts (images get a sandboxing CSP), never cached by a
    shared proxy, readable only by this site, and the name made safe for the header.

    `sensitive` files (trip documents: passports, visas, tickets) are never stored by the
    browser either, so nothing is left in its cache after logging out on a shared computer."""
    headers = {
        "Cache-Control": "no-store" if sensitive else "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "Cross-Origin-Resource-Policy": "same-origin",
        "Referrer-Policy": "no-referrer",
    }
    if kind != "pdf":
        headers["Content-Security-Policy"] = (
            "default-src 'none'; style-src 'unsafe-inline'; sandbox"
        )
    if filename is not None or download:
        name = filename or f"file.{kind}"
        plain = "".join(c for c in name if 32 <= ord(c) < 127 and c not in '"\\') or "file"
        disposition = "attachment" if download else "inline"
        headers["Content-Disposition"] = (
            f"{disposition}; filename=\"{plain}\"; filename*=UTF-8''{quote(name)}"
        )
    return Response(data, media_type=CONTENT_TYPES[kind], headers=headers)
