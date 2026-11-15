"""Uploaded files (trip documents, journal photos): kept by key, outside the database.

- Keys are made here, never from a file's name: `users/<owner>/trips/<trip>/<kind>/<random>.<ext>`
  (so a trip's or an account's files can be removed together), and a key can't point outside
  the storage folder.
- Files are encrypted at rest with AES-256-GCM; the key is bound to the file (as associated
  data), so an encrypted file can't be swapped for another one.
- Files are served only through the API, after the module has checked who is asking (see
  `file_response` for the headers).

On this machine they live under UPLOAD_DIR (backend/uploads, not in git); before launch this
becomes private object storage (S3 / MinIO) behind the same calls.
"""

import base64
import os
import secrets
import shutil
from functools import lru_cache
from pathlib import Path
from urllib.parse import quote

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from fastapi.responses import Response

from app.core.config import get_settings

CONTENT_TYPES = {
    "pdf": "application/pdf",
    "jpg": "image/jpeg",
    "png": "image/png",
    "webp": "image/webp",  # older journal photos only; new uploads are JPEG or PNG
}
MAGIC = b"WFE1"  # an encrypted file starts with this, then a 12-byte nonce


def folder(owner_id: str, trip_id: str, kind: str) -> str:
    """Where a trip's files of one kind go ("documents", "journal")."""
    return f"users/{owner_id}/trips/{trip_id}/{kind}"


def trip_folders(owner_id: str, trip_id: str) -> list[str]:
    """All of a trip's files (and where they were kept before files moved under owners)."""
    return [f"users/{owner_id}/trips/{trip_id}", f"documents/{trip_id}", f"journal/{trip_id}"]


def user_folder(owner_id: str) -> str:
    return f"users/{owner_id}"


class LocalStorage:
    def __init__(self, root: Path, key: bytes | None = None) -> None:
        self.root = root
        self._aes = AESGCM(key or _dev_key(root))

    def _path(self, key: str) -> Path:
        path = (self.root / key).resolve()
        if self.root.resolve() not in path.parents:
            raise ValueError("bad key")
        return path

    def save(self, where: str, data: bytes, kind: str) -> str:
        key = f"{where}/{secrets.token_hex(16)}.{kind}"
        path = self._path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        nonce = os.urandom(12)
        path.write_bytes(MAGIC + nonce + self._aes.encrypt(nonce, data, key.encode()))
        return key

    def read(self, key: str) -> bytes | None:
        """The file's bytes, or None if it's gone."""
        path = self._path(key)
        if not path.is_file():
            return None
        raw = path.read_bytes()
        if not raw.startswith(MAGIC):
            return raw  # kept before encryption was added
        nonce, body = raw[4:16], raw[16:]
        return self._aes.decrypt(nonce, body, key.encode())

    def delete(self, key: str) -> None:
        self._path(key).unlink(missing_ok=True)

    def delete_folder(self, where: str) -> None:
        """Everything under a folder (a trip's or an account's files)."""
        path = self._path(where)
        if path.is_dir():
            shutil.rmtree(path, ignore_errors=True)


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


@lru_cache(maxsize=1)
def _local(root: str, key: str | None) -> LocalStorage:
    return LocalStorage(Path(root), base64.b64decode(key) if key else None)


def get_storage() -> LocalStorage:
    settings = get_settings()
    return _local(str(settings.upload_dir), settings.upload_key)


def file_response(
    data: bytes, kind: str, *, filename: str | None = None, download: bool = False
) -> Response:
    """A stored file, served so the browser treats it as exactly that file and nothing else:
    its real type (no sniffing), no scripts (images get a sandboxing CSP), never cached by a
    shared proxy, readable only by this site, and the name made safe for the header."""
    headers = {
        "Cache-Control": "private, max-age=3600",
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
