"""A trip's documents: kept for the trip's owner only, and only until the trip is over.

Passport scans, visas and tickets aren't needed after the journey, so they are deleted the day
after the trip's end date (`purge_finished`, run by the worker). Two days before the end, the
owner gets an email to download anything they want to keep (`remind_before_deletion`). A
finished trip takes no new documents. Trips without dates keep theirs.
"""

from datetime import date, timedelta
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy import update as sql_update
from sqlalchemy.orm import Session

from app.core.audit import audit
from app.core.config import get_settings
from app.core.db import utcnow
from app.core.errors import ApiError
from app.core.storage import Storage, folder
from app.modules.auth import service as auth
from app.modules.documents.models import TripDocument
from app.modules.documents.schemas import DocumentOut, DocumentUpdateIn
from app.modules.mail import service as mail
from app.modules.mail.letter import Button, Letter, Note
from app.modules.trips import service as trips
from app.modules.trips.models import Trip

REMIND_DAYS_BEFORE_END = 2

ALLOWED = {"pdf", "jpg", "png"}
MAX_PER_TRIP = 200
# all of one traveller's documents together
QUOTA_BYTES = 1024 * 1024 * 1024


def to_out(d: TripDocument) -> DocumentOut:
    return DocumentOut(
        id=d.id,
        category=d.category,
        file_type=d.file_type,
        title=d.title,
        subtitle=d.subtitle,
        filename=d.filename,
        size=d.size,
        created_at=d.created_at,
        url=f"/trips/{d.trip_id}/documents/{d.id}/file",
    )


def for_trip(db: Session, owner_id: str, trip_id: str) -> list[TripDocument]:
    trips.get_own(db, owner_id, trip_id)
    return list(
        db.scalars(
            select(TripDocument)
            .where(TripDocument.trip_id == trip_id)
            .order_by(TripDocument.created_at)
        )
    )


def _own(db: Session, owner_id: str, trip_id: str, doc_id: str) -> TripDocument:
    trips.get_own(db, owner_id, trip_id)
    doc = db.get(TripDocument, doc_id)
    if doc is None or doc.trip_id != trip_id:
        raise ApiError(404, "document_not_found", "This document doesn't exist any more.")
    return doc


def deleted_on(end_date: date) -> date:
    """The day a trip's documents are deleted: the day after it ends."""
    return end_date + timedelta(days=1)


def _finished(trip: Trip, today: date) -> bool:
    return trip.end_date is not None and deleted_on(trip.end_date) <= today


def check_can_add(db: Session, owner_id: str, trip_id: str) -> None:
    """Your own trip, not over yet, with room for another file (by count and storage quota)."""
    trip = trips.get_own(db, owner_id, trip_id)
    if _finished(trip, date.today()):
        raise ApiError(
            409,
            "trip_finished",
            "This trip is over, so documents can't be added. "
            "Wayfar deletes a trip's documents the day after it ends.",
        )
    count = db.scalar(
        select(func.count()).select_from(TripDocument).where(TripDocument.trip_id == trip_id)
    )
    if (count or 0) >= MAX_PER_TRIP:
        raise ApiError(
            409, "too_many_documents", f"This trip already has {MAX_PER_TRIP} documents."
        )
    mine = [t.id for t in trips.mine(db, owner_id)]
    used = db.scalar(
        select(func.coalesce(func.sum(TripDocument.size), 0)).where(TripDocument.trip_id.in_(mine))
    )
    if (used or 0) >= QUOTA_BYTES:
        raise ApiError(
            409, "storage_full", "Your documents use all 1 GB of space. Delete some to add more."
        )


def _title_from(filename: str) -> str:
    stem = Path(filename).stem.replace("_", " ").strip()
    return (" ".join(stem.split()) or "Document")[:120]


def add(
    db: Session,
    storage: Storage,
    owner_id: str,
    trip_id: str,
    data: bytes,
    kind: str,
    filename: str,
    title: str | None,
    category: str | None,
) -> TripDocument:
    """Keeps the file and lists it; the title starts as the file name (the dialog edits it)."""
    check_can_add(db, owner_id, trip_id)
    key = storage.save(folder(owner_id, trip_id, "documents"), data, kind)
    name = Path(filename).name[:200] or f"document.{kind}"
    doc = TripDocument(
        trip_id=trip_id,
        category=category or "other",
        file_type=kind,
        title=(" ".join((title or "").split()) or _title_from(name))[:120],
        filename=name,
        size=len(data),
        storage_key=key,
    )
    db.add(doc)
    db.commit()
    return doc


def update(
    db: Session, owner_id: str, trip_id: str, doc_id: str, data: DocumentUpdateIn
) -> TripDocument:
    doc = _own(db, owner_id, trip_id, doc_id)
    sent = data.model_fields_set
    if "title" in sent and data.title:
        doc.title = data.title
    if "category" in sent and data.category:
        doc.category = data.category
    if "subtitle" in sent:
        doc.subtitle = data.subtitle or None
    db.commit()
    return doc


def delete(db: Session, storage: Storage, owner_id: str, trip_id: str, doc_id: str) -> None:
    doc = _own(db, owner_id, trip_id, doc_id)
    key = doc.storage_key
    db.delete(doc)
    db.commit()
    storage.delete(key)


def file_of(
    db: Session, storage: Storage, owner_id: str, trip_id: str, doc_id: str
) -> tuple[bytes | None, str, str]:
    """The stored file (None if it's gone), its type and the name to download it as."""
    doc = _own(db, owner_id, trip_id, doc_id)
    return storage.read(doc.storage_key), doc.file_type, doc.filename


# ---------------- for the worker ----------------


def _trips_with_documents(db: Session, *, unreminded: bool = False) -> list[Trip]:
    stmt = select(TripDocument.trip_id).distinct()
    if unreminded:
        stmt = stmt.where(TripDocument.reminded_at.is_(None))
    return trips.by_ids(db, list(db.scalars(stmt)))


def purge_finished(db: Session, storage: Storage, today: date | None = None) -> int:
    """Deletes the documents of every trip that ended before today (rows, then files).
    Returns how many were deleted."""
    today = today or date.today()
    ended = {t.id: t for t in _trips_with_documents(db) if _finished(t, today)}
    if not ended:
        return 0
    docs = list(db.scalars(select(TripDocument).where(TripDocument.trip_id.in_(list(ended)))))
    for doc in docs:
        db.delete(doc)
    db.commit()
    for doc in docs:
        storage.delete(doc.storage_key)
        audit("document.expired", ended[doc.trip_id].owner_id, trip=doc.trip_id, document=doc.id)
    return len(docs)


def _day(d: date) -> str:
    return f"{d:%A}, {d.day} {d:%B}"


def remind_before_deletion(db: Session, today: date | None = None) -> int:
    """Emails each owner whose trip ends within two days and has documents: they will be
    deleted the day after, so download anything worth keeping. Once per trip. Returns how
    many emails were queued."""
    today = today or date.today()
    reminded = set(
        db.scalars(
            select(TripDocument.trip_id).where(TripDocument.reminded_at.is_not(None)).distinct()
        )
    )
    due = [
        t
        for t in _trips_with_documents(db, unreminded=True)
        if t.id not in reminded
        and t.end_date is not None
        and today <= t.end_date <= today + timedelta(days=REMIND_DAYS_BEFORE_END)
    ]
    if not due:
        return 0
    owners = auth.users_by_id(db, list({t.owner_id for t in due}))
    site = get_settings().frontend_url
    for trip in due:
        assert trip.end_date is not None
        owner = owners.get(trip.owner_id)
        n = count_for(db, [trip.id])
        if owner is not None:
            title = mail.plain(trip.title)
            files = "1 file" if n == 1 else f"{n} files"
            mail.send(
                db,
                owner.email,
                f"Download your {title} documents before they're deleted",
                Letter(
                    "Download your documents",
                    [
                        f"Hi {mail.first_name(owner.name)}, your trip “{title}” ends on "
                        f"{_day(trip.end_date)}. Wayfar deletes a trip's documents the day after "
                        f"it ends: {files} will be deleted on {_day(deleted_on(trip.end_date))}.",
                        "Download anything you want to keep before then.",
                        Button("Open your documents", f"{site}/trips/{trip.id}/documents"),
                        Note(
                            "Why we delete them",
                            "It keeps your passport and other documents safe. Your plan and "
                            "journal stay.",
                        ),
                    ],
                    preview=f"{files} will be deleted on {_day(deleted_on(trip.end_date))}.",
                ),
            )
        db.execute(
            sql_update(TripDocument)
            .where(TripDocument.trip_id == trip.id)
            .values(reminded_at=utcnow())
        )
    db.commit()
    return len(due)


# ---------------- for the account module ----------------


def remove_all(db: Session, trip_id: str) -> None:
    """Every document of a trip, when its owner deletes their account and the trip goes to a
    companion. Only the rows: the files go with the owner's folder. Not committed."""
    for doc in db.scalars(select(TripDocument).where(TripDocument.trip_id == trip_id)):
        db.delete(doc)


def count_for(db: Session, trip_ids: list[str]) -> int:
    if not trip_ids:
        return 0
    stmt = select(func.count()).where(TripDocument.trip_id.in_(trip_ids))
    return db.scalar(stmt) or 0
