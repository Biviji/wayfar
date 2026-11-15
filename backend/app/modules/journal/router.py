from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, File, UploadFile, status
from fastapi.responses import Response

from app.core.audit import audit
from app.core.db import DbSession
from app.core.errors import ApiError
from app.core.storage import LocalStorage, file_response, get_storage
from app.core.uploads import check_rate, read_upload
from app.modules.auth.router import CurrentUser
from app.modules.journal import service
from app.modules.journal.schemas import JournalDayIn, JournalDayOut, PhotoOut

router = APIRouter(prefix="/trips/{trip_id}/journal", tags=["journal"])

StorageDep = Annotated[LocalStorage, Depends(get_storage)]


@router.get("", response_model=list[JournalDayOut])
def journal(trip_id: str, user: CurrentUser, db: DbSession) -> list[JournalDayOut]:
    """The days that have a note, places or photos."""
    return service.for_trip(db, user.id, trip_id)


@router.put("/{day}", response_model=JournalDayOut)
def save_day(
    trip_id: str, day: date, data: JournalDayIn, user: CurrentUser, db: DbSession
) -> JournalDayOut:
    """Saves a day's title, note and places (days still ahead can't be written yet)."""
    return service.save_day(db, user.id, trip_id, day, data)


@router.post("/{day}/photos", response_model=PhotoOut, status_code=status.HTTP_201_CREATED)
async def add_photo(
    trip_id: str,
    day: date,
    user: CurrentUser,
    db: DbSession,
    storage: StorageDep,
    file: Annotated[UploadFile, File(description="JPEG or PNG, up to 20 MB")],
) -> PhotoOut:
    service.check_can_add(db, user.id, trip_id, day)  # before reading the file
    check_rate(user.id)
    data, kind = await read_upload(file, service.PHOTO_TYPES)
    photo = service.add_photo(db, storage, user.id, trip_id, day, data, kind)
    audit("photo.upload", user.id, trip=trip_id, photo=photo.id)
    return photo


@router.delete("/photos/{photo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_photo(
    trip_id: str, photo_id: str, user: CurrentUser, db: DbSession, storage: StorageDep
) -> None:
    service.delete_photo(db, storage, user.id, trip_id, photo_id)
    audit("photo.delete", user.id, trip=trip_id, photo=photo_id)


@router.get("/photos/{photo_id}", response_class=Response)
def photo_file(
    trip_id: str, photo_id: str, user: CurrentUser, db: DbSession, storage: StorageDep
) -> Response:
    data, kind = service.photo_file(db, storage, user.id, trip_id, photo_id)
    if data is None:
        raise ApiError(404, "file_missing", "This photo isn't available any more.")
    return file_response(data, kind)
