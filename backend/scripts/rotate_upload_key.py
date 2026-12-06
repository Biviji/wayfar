"""Re-encrypts every stored file with the current UPLOAD_KEY (key rotation).

Steps (deploy/README.md → Uploaded files):

1. Make a new key: `python -c "import os, base64; print(base64.b64encode(os.urandom(32)).decode())"`
2. `.env`: the new key in UPLOAD_KEY, the old one in UPLOAD_KEYS_OLD; restart. Everything keeps
   working: old files are read with the old key, new files use the new one.
3. Run this script. It rewrites each file that isn't under the new key yet: trip documents,
   journal photos, trip covers and profile photos.
4. When it reports `0 left`, remove UPLOAD_KEYS_OLD and restart.

Safe to stop and run again: a file already under the new key is skipped.

    python -m scripts.rotate_upload_key
"""

from sqlalchemy import select

from app.core.db import SessionLocal
from app.core.storage import UnknownKeyError, get_storage
from app.models import JournalPhoto, PublicProfile, Trip, TripDocument


def stored_keys() -> list[str]:
    """Every file the database points at."""
    with SessionLocal() as db:
        keys = [
            *db.scalars(select(TripDocument.storage_key)),
            *db.scalars(select(JournalPhoto.storage_key)),
            *db.scalars(select(Trip.cover_key).where(Trip.cover_key.is_not(None))),
            *db.scalars(
                select(PublicProfile.avatar_key).where(PublicProfile.avatar_key.is_not(None))
            ),
        ]
    return [k for k in keys if k]


def main() -> int:
    storage = get_storage()
    rewritten = current = failed = 0
    for key in stored_keys():
        try:
            if storage.reencrypt(key):
                rewritten += 1
            else:
                current += 1
        except UnknownKeyError:
            failed += 1  # logged by storage: its key isn't in UPLOAD_KEY or UPLOAD_KEYS_OLD
    print(f"re-encrypted {rewritten}, already current or gone {current}, {failed} left")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
