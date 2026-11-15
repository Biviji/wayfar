"""One-off: bring files uploaded before the upload hardening up to date.

For every trip document and journal photo still kept the old way (`documents/<trip>/…`,
`journal/<trip>/…`, unencrypted), this

- strips metadata from JPEG/PNG photos (GPS location, camera, owner) the way new uploads are;
- saves the file encrypted under its owner (`users/<owner>/trips/<trip>/…`);
- points the database row at the new key, then removes the old file.

Safe to run again: files already moved are skipped.

    py -m uv run python -m scripts.secure_uploads
"""

from sqlalchemy import select

from app.core.db import SessionLocal
from app.core.errors import ApiError
from app.core.storage import folder, get_storage
from app.core.uploads import clean_image
from app.models import JournalPhoto, Trip, TripDocument


def main() -> None:
    storage = get_storage()
    moved = cleaned = missing = 0
    with SessionLocal() as db:
        owners = {t.id: t.owner_id for t in db.scalars(select(Trip))}
        rows: list[tuple[TripDocument | JournalPhoto, str]] = [
            *((d, "documents") for d in db.scalars(select(TripDocument))),
            *((p, "journal") for p in db.scalars(select(JournalPhoto))),
        ]
        for row, kind in rows:
            if row.storage_key.startswith("users/"):
                continue
            data = storage.read(row.storage_key)
            if data is None:
                missing += 1
                continue
            if kind == "journal" and row.file_type in ("jpg", "png"):
                try:
                    data = clean_image(data, row.file_type)
                    cleaned += 1
                except ApiError:
                    pass  # kept as it was; it still gets encrypted
            old = row.storage_key
            row.storage_key = storage.save(
                folder(owners[row.trip_id], row.trip_id, kind), data, row.file_type
            )
            if isinstance(row, TripDocument):
                row.size = len(data)
            db.commit()
            storage.delete(old)
            moved += 1
    print(f"moved and encrypted {moved} files, cleaned {cleaned} photos, {missing} missing")


if __name__ == "__main__":
    main()
