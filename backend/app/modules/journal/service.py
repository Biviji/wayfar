"""The trip journal: a note, photos and places for each day, kept by the trip's owner.

A day opens on its date: days still ahead can't be written yet. (Publishing the journal as a
public recap comes with the recap page.)
"""

from collections import defaultdict
from datetime import date, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.core.storage import Storage, folder
from app.modules.journal.models import JournalDay, JournalPhoto
from app.modules.journal.schemas import JournalDayIn, JournalDayOut, PhotoOut
from app.modules.trips import service as trips
from app.modules.trips.models import Trip

PHOTO_TYPES = {"jpg", "png"}
PHOTOS_PER_DAY = 20


def _photo_out(p: JournalPhoto) -> PhotoOut:
    return PhotoOut(id=p.id, url=f"/trips/{p.trip_id}/journal/photos/{p.id}")


def for_trip(db: Session, owner_id: str, trip_id: str) -> list[JournalDayOut]:
    """Every day that has something written, a place or a photo, in date order."""
    trips.get_own(db, owner_id, trip_id)
    entries = {
        d.day: d for d in db.scalars(select(JournalDay).where(JournalDay.trip_id == trip_id))
    }
    photos: dict[date, list[JournalPhoto]] = defaultdict(list)
    for p in db.scalars(
        select(JournalPhoto)
        .where(JournalPhoto.trip_id == trip_id)
        .order_by(JournalPhoto.created_at)
    ):
        photos[p.day].append(p)
    out = []
    for day in sorted(set(entries) | set(photos)):
        e = entries.get(day)
        out.append(
            JournalDayOut(
                day=day,
                title=e.title if e else None,
                note=e.note if e else "",
                places=list(e.places) if e else [],
                photos=[_photo_out(p) for p in photos.get(day, [])],
            )
        )
    return out


def _open_day(trip: Trip, day: date) -> None:
    """Only the trip's own days, and only once they've come (a day of slack for time zones)."""
    if trip.start_date is None or trip.end_date is None:
        raise ApiError(409, "no_dates", "Add the trip's dates to start its journal.")
    if not trip.start_date <= day <= trip.end_date:
        raise ApiError(404, "not_a_trip_day", "That day isn't part of this trip.")
    if day > date.today() + timedelta(days=1):
        raise ApiError(409, "day_not_open", f"This day opens on {day.day} {day:%b}.")


def save_day(
    db: Session, owner_id: str, trip_id: str, day: date, data: JournalDayIn
) -> JournalDayOut:
    trip = trips.get_own(db, owner_id, trip_id)
    _open_day(trip, day)
    entry = db.scalar(
        select(JournalDay).where(JournalDay.trip_id == trip_id, JournalDay.day == day)
    )
    if entry is None:
        entry = JournalDay(trip_id=trip_id, day=day)
        db.add(entry)
    entry.title = data.title or None
    entry.note = data.note.strip()
    entry.places = data.places
    db.commit()
    return next(d for d in for_trip(db, owner_id, trip_id) if d.day == day)


def check_can_add(db: Session, owner_id: str, trip_id: str, day: date) -> None:
    """Your own trip, a day that's open, and room for another photo that day."""
    trip = trips.get_own(db, owner_id, trip_id)
    _open_day(trip, day)
    count = db.scalar(
        select(func.count())
        .select_from(JournalPhoto)
        .where(JournalPhoto.trip_id == trip_id, JournalPhoto.day == day)
    )
    if (count or 0) >= PHOTOS_PER_DAY:
        raise ApiError(409, "too_many_photos", "A day can have up to 20 photos.")


def add_photo(
    db: Session,
    storage: Storage,
    owner_id: str,
    trip_id: str,
    day: date,
    data: bytes,
    kind: str,
) -> PhotoOut:
    check_can_add(db, owner_id, trip_id, day)
    key = storage.save(folder(owner_id, trip_id, "journal"), data, kind)
    photo = JournalPhoto(trip_id=trip_id, day=day, file_type=kind, storage_key=key)
    db.add(photo)
    db.commit()
    return _photo_out(photo)


def _photo(db: Session, owner_id: str, trip_id: str, photo_id: str) -> JournalPhoto:
    trips.get_own(db, owner_id, trip_id)
    photo = db.get(JournalPhoto, photo_id)
    if photo is None or photo.trip_id != trip_id:
        raise ApiError(404, "photo_not_found", "This photo doesn't exist any more.")
    return photo


def delete_photo(db: Session, storage: Storage, owner_id: str, trip_id: str, photo_id: str) -> None:
    photo = _photo(db, owner_id, trip_id, photo_id)
    key = photo.storage_key
    db.delete(photo)
    db.commit()
    storage.delete(key)


def photo_file(
    db: Session, storage: Storage, owner_id: str, trip_id: str, photo_id: str
) -> tuple[bytes | None, str]:
    photo = _photo(db, owner_id, trip_id, photo_id)
    return storage.read(photo.storage_key), photo.file_type


# ---------------- for other modules (who may see it is checked there) ----------------


def days_of(db: Session, trip_id: str) -> list[tuple[JournalDay | None, date, list[JournalPhoto]]]:
    """Each day with a note, places or photos, in date order: (entry, day, photos)."""
    entries = {
        d.day: d for d in db.scalars(select(JournalDay).where(JournalDay.trip_id == trip_id))
    }
    photos: dict[date, list[JournalPhoto]] = defaultdict(list)
    for p in db.scalars(
        select(JournalPhoto)
        .where(JournalPhoto.trip_id == trip_id)
        .order_by(JournalPhoto.created_at)
    ):
        photos[p.day].append(p)
    return [(entries.get(d), d, photos.get(d, [])) for d in sorted(set(entries) | set(photos))]


def any_photo_file(
    db: Session, storage: Storage, trip_id: str, photo_id: str
) -> tuple[bytes | None, str]:
    photo = db.get(JournalPhoto, photo_id)
    if photo is None or photo.trip_id != trip_id:
        raise ApiError(404, "photo_not_found", "This photo doesn't exist any more.")
    return storage.read(photo.storage_key), photo.file_type


def remove_all(db: Session, trip_id: str) -> None:
    """A trip's whole journal, when its owner deletes their account and the trip goes to a
    companion. Only the rows: the photos go with the owner's folder. Not committed."""
    for model in (JournalPhoto, JournalDay):
        for row in db.scalars(select(model).where(model.trip_id == trip_id)):
            db.delete(row)
