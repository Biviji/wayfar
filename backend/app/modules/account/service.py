"""The account as a whole: what deleting it removes, deleting it, and a copy of everything in
it to download (the privacy law rights to erasure and to one's data). It only coordinates:
each module's own data is read and removed through that module's service."""

import json
import re
import zipfile
from datetime import UTC, datetime
from tempfile import SpooledTemporaryFile
from typing import IO, Any

from sqlalchemy.orm import Session

from app.core.storage import Storage, trip_folders, user_folder
from app.modules.account.schemas import AccountSummaryOut
from app.modules.auth import service as auth
from app.modules.auth.models import User
from app.modules.bookings import service as bookings
from app.modules.documents import service as documents
from app.modules.itinerary import service as itinerary
from app.modules.journal import service as journal
from app.modules.people import service as people
from app.modules.profile import service as travel_profile
from app.modules.profile.schemas import TravelProfileOut
from app.modules.recap import service as recap
from app.modules.saved import service as saved
from app.modules.trips import service as trips
from app.modules.trips.models import Trip

# ---------------- deleting ----------------


def summary(db: Session, user: User) -> AccountSummaryOut:
    owned = trips.mine(db, user.id)
    return AccountSummaryOut(
        trips=len(owned),
        shared_trips=sum(1 for t in owned if trips.companion_count(db, t.id)),
        documents=documents.count_for(db, [t.id for t in owned]),
        followers=people.follower_count(db, user.id),
    )


def delete(db: Session, storage: Storage, user: User, password: str) -> None:
    """Deletes the account right away, with everything in it.

    A trip with companions stays with them: the first editor (else viewer) becomes its owner,
    and what was only the old owner's (documents, journal, cover, the published recap) goes.
    Every other trip goes entirely. Files are deleted last, once the database has let go."""
    auth.confirm_deletion(db, user, password)
    folders = [user_folder(user.id)]
    for trip in trips.mine(db, user.id):
        # where files were kept before they moved under their owner's folder
        folders += [f for f in trip_folders(user.id, trip.id) if not f.startswith(folders[0])]
        heir = trips.heir(db, trip)
        if heir is not None:
            documents.remove_all(db, trip.id)
            journal.remove_all(db, trip.id)
            recap.remove_all(db, trip.id)
            trips.hand_over(db, trip, heir, user)
    # the trips' new owners are written before the account (and its other trips) cascade away
    db.flush()
    auth.remove(db, user)
    db.commit()
    for where in folders:
        storage.delete_folder(where)


# ---------------- downloading ----------------

README = """Your Wayfar data, as of {when}.

account.json      your account, travel profile, public profile and who you follow
saved.json        saved destinations
comments.json     what you wrote under other travellers' trips
avatar.jpg        your profile photo (if you added one)
trips/            one folder per trip: trip.json (the trip, its plan and bookings, and for
                  your own trips the journal), your documents, journal photos and cover

Passport and visa scans are in this file unencrypted: keep it somewhere safe and delete it
when you no longer need it.
"""

_UNSAFE = re.compile(r'[\\/:*?"<>|\x00-\x1f]+')
_EXT = {"application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}


def _safe(name: str, limit: int = 60) -> str:
    cleaned = _UNSAFE.sub(" ", name).strip(" .")
    return cleaned[:limit].strip() or "untitled"


class _Zip:
    """A zip being written, with unique names inside each folder."""

    def __init__(self, file: IO[bytes]) -> None:
        self.zip = zipfile.ZipFile(file, "w", zipfile.ZIP_DEFLATED)
        self.names: set[str] = set()

    def _unique(self, path: str) -> str:
        stem, dot, ext = path.rpartition(".")
        if not dot or "/" in ext:
            stem, ext = path, ""
        candidate, n = path, 2
        while candidate.lower() in self.names:
            candidate = f"{stem} ({n}).{ext}" if ext else f"{stem} ({n})"
            n += 1
        self.names.add(candidate.lower())
        return candidate

    def json(self, path: str, data: Any) -> None:
        text = json.dumps(data, indent=2, ensure_ascii=False, default=str)
        self.zip.writestr(self._unique(path), text)

    def file(self, path: str, data: bytes | None) -> None:
        if data is not None:
            self.zip.writestr(self._unique(path), data)

    def close(self) -> None:
        self.zip.close()


def _dump(rows: list[Any]) -> list[dict[str, Any]]:
    return [r.model_dump(mode="json") for r in rows]


def _trip(db: Session, storage: Storage, out: _Zip, user: User, trip: Trip, n: int) -> None:
    here = f"trips/{n:02d} {_safe(trip.title)}"
    own = trip.owner_id == user.id
    data: dict[str, Any] = {
        "trip": trips.to_out(db, trip, user.id).model_dump(mode="json"),
        "plan": _dump([itinerary.to_out(i) for i in itinerary.for_trip(db, user.id, trip.id)]),
        "bookings": _dump([bookings.to_out(b) for b in bookings.for_trip(db, user.id, trip.id)]),
    }
    if own:
        data["journal"] = _dump(journal.for_trip(db, user.id, trip.id))
        for doc in documents.for_trip(db, user.id, trip.id):
            out.file(f"{here}/documents/{_safe(doc.filename, 100)}", storage.read(doc.storage_key))
        for _entry, day, photos in journal.days_of(db, trip.id):
            for photo in photos:
                ext = _EXT.get(photo.file_type, "jpg")
                out.file(f"{here}/journal/{day.isoformat()}.{ext}", storage.read(photo.storage_key))
        if trip.cover_key:
            out.file(f"{here}/cover.jpg", storage.read(trip.cover_key))
    out.json(f"{here}/trip.json", data)


def export(db: Session, storage: Storage, user: User) -> IO[bytes]:
    """A zip of everything the account holds, ready to read from the start. Large files spill
    from memory to a temporary file."""
    file: IO[bytes] = SpooledTemporaryFile(max_size=32 * 1024 * 1024)  # noqa: SIM115
    out = _Zip(file)
    now = datetime.now(UTC)
    out.zip.writestr("README.txt", README.format(when=now.strftime("%d %B %Y, %H:%M UTC")))

    profile = people.profile_of(db, user.id)
    travel = travel_profile.get(db, user.id)
    followers, following = people.follow_lists(db, user.id)
    out.json(
        "account.json",
        {
            "name": user.name,
            "email": user.email,
            "created_at": user.created_at,
            "email_verified_at": user.email_verified_at,
            "terms_accepted_at": user.terms_accepted_at,
            "marketing_emails": user.marketing_opt_in,
            "signs_in_with_password": user.password_hash is not None,
            "travel_profile": (
                TravelProfileOut.model_validate(travel, from_attributes=True).model_dump(
                    mode="json"
                )
                if travel
                else None
            ),
            "public_profile": (
                {"username": profile.username, "bio": profile.bio, "location": profile.location}
                if profile
                else None
            ),
            "followers": followers,
            "following": following,
        },
    )
    out.json("saved.json", _dump(saved.destinations(db, user.id)))
    out.json(
        "comments.json",
        [
            {"trip_id": c.trip_id, "text": c.text, "written_at": c.created_at}
            for c in recap.comments_by(db, user.id)
        ],
    )
    if profile and profile.avatar_key:
        out.file("avatar.jpg", storage.read(profile.avatar_key))

    for n, trip in enumerate(trips.with_shared(db, user.id), start=1):
        _trip(db, storage, out, user, trip, n)
    out.close()
    file.seek(0)
    return file
