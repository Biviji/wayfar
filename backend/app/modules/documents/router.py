from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from fastapi.responses import FileResponse

from app.core.db import DbSession
from app.core.errors import ApiError
from app.core.storage import CONTENT_TYPES, LocalStorage, get_storage, read_upload
from app.modules.auth.router import CurrentUser
from app.modules.documents import service
from app.modules.documents.schemas import Category, DocumentOut, DocumentUpdateIn

router = APIRouter(prefix="/trips/{trip_id}/documents", tags=["documents"])

StorageDep = Annotated[LocalStorage, Depends(get_storage)]


@router.get("", response_model=list[DocumentOut])
def list_documents(trip_id: str, user: CurrentUser, db: DbSession) -> list[DocumentOut]:
    return [service.to_out(d) for d in service.for_trip(db, user.id, trip_id)]


@router.post("", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
async def upload_document(
    trip_id: str,
    user: CurrentUser,
    db: DbSession,
    storage: StorageDep,
    file: Annotated[UploadFile, File(description="PDF, JPG or PNG, up to 20 MB")],
    title: Annotated[str | None, Form(max_length=120)] = None,
    category: Annotated[Category | None, Form()] = None,
) -> DocumentOut:
    """Adds a file to the trip (its type is read from the file itself, never its name)."""
    data, kind = await read_upload(file, service.ALLOWED)
    doc = service.add(
        db, storage, user.id, trip_id, data, kind, file.filename or "", title, category
    )
    return service.to_out(doc)


@router.patch("/{doc_id}", response_model=DocumentOut)
def update_document(
    trip_id: str, doc_id: str, data: DocumentUpdateIn, user: CurrentUser, db: DbSession
) -> DocumentOut:
    return service.to_out(service.update(db, user.id, trip_id, doc_id, data))


@router.delete("/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    trip_id: str, doc_id: str, user: CurrentUser, db: DbSession, storage: StorageDep
) -> None:
    service.delete(db, storage, user.id, trip_id, doc_id)


@router.get("/{doc_id}/file", response_class=FileResponse)
def document_file(
    trip_id: str,
    doc_id: str,
    user: CurrentUser,
    db: DbSession,
    storage: StorageDep,
    download: Annotated[bool, Query()] = False,
) -> FileResponse:
    """The file: shown in the browser, or saved with its own name (`?download=true`)."""
    path, kind, name = service.file_of(db, storage, user.id, trip_id, doc_id)
    if not path.is_file():
        raise ApiError(404, "file_missing", "This file isn't available any more.")
    return FileResponse(
        path,
        media_type=CONTENT_TYPES[kind],
        filename=name,
        content_disposition_type="attachment" if download else "inline",
        headers={"Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff"},
    )
