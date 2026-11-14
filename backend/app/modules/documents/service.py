"""A trip's documents: kept for the trip's owner only (companions come later)."""

from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.core.storage import LocalStorage
from app.modules.documents.models import TripDocument
from app.modules.documents.schemas import DocumentOut, DocumentUpdateIn
from app.modules.trips import service as trips

ALLOWED = {"pdf", "jpg", "png"}
MAX_PER_TRIP = 200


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


def _title_from(filename: str) -> str:
    stem = Path(filename).stem.replace("_", " ").strip()
    return (" ".join(stem.split()) or "Document")[:120]


def add(
    db: Session,
    storage: LocalStorage,
    owner_id: str,
    trip_id: str,
    data: bytes,
    kind: str,
    filename: str,
    title: str | None,
    category: str | None,
) -> TripDocument:
    """Keeps the file and lists it; the title starts as the file name (the dialog edits it)."""
    trips.get_own(db, owner_id, trip_id)
    count = len(for_trip(db, owner_id, trip_id))
    if count >= MAX_PER_TRIP:
        raise ApiError(409, "too_many_documents", "This trip already has 200 documents.")
    key = storage.save(f"documents/{trip_id}", data, kind)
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


def delete(db: Session, storage: LocalStorage, owner_id: str, trip_id: str, doc_id: str) -> None:
    doc = _own(db, owner_id, trip_id, doc_id)
    key = doc.storage_key
    db.delete(doc)
    db.commit()
    storage.delete(key)


def file_of(
    db: Session, storage: LocalStorage, owner_id: str, trip_id: str, doc_id: str
) -> tuple[Path, str, str]:
    """The stored file's path, its type and the name to download it as."""
    doc = _own(db, owner_id, trip_id, doc_id)
    return storage.path(doc.storage_key), doc.file_type, doc.filename
