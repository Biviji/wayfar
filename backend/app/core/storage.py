"""Uploaded files (trip documents, journal photos): kept by key, outside the database.

On this machine they live under UPLOAD_DIR (backend/uploads, not in git); before launch this
becomes object storage (S3 / MinIO) behind the same three calls.
"""

import secrets
from functools import lru_cache
from pathlib import Path

from fastapi import UploadFile

from app.core.config import get_settings
from app.core.errors import ApiError

# what a file starts with, by type: checked on the bytes, never trusted from the name
SIGNATURES: dict[str, tuple[bytes, ...]] = {
    "pdf": (b"%PDF",),
    "jpg": (b"\xff\xd8\xff",),
    "png": (b"\x89PNG\r\n\x1a\n",),
}
CONTENT_TYPES = {
    "pdf": "application/pdf",
    "jpg": "image/jpeg",
    "png": "image/png",
    "webp": "image/webp",
}
MAX_BYTES = 20 * 1024 * 1024


def sniff(data: bytes) -> str | None:
    """The file's real type (pdf, jpg, png, webp), or None."""
    for kind, starts in SIGNATURES.items():
        if any(data.startswith(s) for s in starts):
            return kind
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


async def read_upload(file: UploadFile, allowed: set[str]) -> tuple[bytes, str]:
    """The uploaded bytes and their type, or a 413/415 the form can show."""
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ApiError(413, "file_too_big", "That file is over 20 MB. Choose a smaller one.")
    kind = sniff(data)
    if kind is None or kind not in allowed:
        names = ", ".join(sorted(k.upper() for k in allowed))
        raise ApiError(415, "file_type", f"That kind of file can't be added here. Use {names}.")
    return data, kind


class LocalStorage:
    def __init__(self, root: Path) -> None:
        self.root = root

    def _path(self, key: str) -> Path:
        path = (self.root / key).resolve()
        if self.root.resolve() not in path.parents:
            raise ValueError("bad key")
        return path

    def save(self, folder: str, data: bytes, kind: str) -> str:
        key = f"{folder}/{secrets.token_hex(16)}.{kind}"
        path = self._path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return key

    def path(self, key: str) -> Path:
        return self._path(key)

    def delete(self, key: str) -> None:
        self._path(key).unlink(missing_ok=True)


@lru_cache(maxsize=1)
def _local(root: str) -> LocalStorage:
    return LocalStorage(Path(root))


def get_storage() -> LocalStorage:
    return _local(str(get_settings().upload_dir))
