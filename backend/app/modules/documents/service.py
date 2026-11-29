"""A trip's documents: kept for the trip's owner only (companions come later)."""

from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.core.storage import Storage, folder
from app.modules.documents.models import TripDocument
from app.modules.documents.schemas import DocumentOut, DocumentUpdateIn
from app.modules.trips import service as trips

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


def check_can_add(db: Session, owner_id: str, trip_id: str) -> None:
    """Your own trip, with room for another file (by count and by your storage quota)."""
    trips.get_own(db, owner_id, trip_id)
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
