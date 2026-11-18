from typing import Annotated

from fastapi import APIRouter, Depends, File, Response, UploadFile, status
from fastapi.concurrency import run_in_threadpool

from app.core.audit import audit
from app.core.db import DbSession
from app.core.errors import ApiError
from app.core.storage import LocalStorage, file_response, get_storage
from app.core.uploads import COVER_MAX_BYTES, check_rate, cover_image, read_upload
from app.modules.auth.router import CurrentUser
from app.modules.people import service as people
from app.modules.trips import service
from app.modules.trips.schemas import TripIn, TripOut, TripUpdateIn

router = APIRouter(prefix="/trips", tags=["trips"])


@router.get("", response_model=list[TripOut])
def my_trips(user: CurrentUser, db: DbSession) -> list[TripOut]:
    return [service.to_out(db, t, user.id) for t in service.mine(db, user.id)]


@router.post("", response_model=TripOut, status_code=status.HTTP_201_CREATED)
def create_trip(data: TripIn, user: CurrentUser, db: DbSession) -> TripOut:
    return service.to_out(db, service.create(db, user.id, data), user.id)


@router.get("/{trip_id}", response_model=TripOut)
def get_trip(trip_id: str, user: CurrentUser, db: DbSession) -> TripOut:
    return service.to_out(db, service.get_own(db, user.id, trip_id), user.id)


@router.patch("/{trip_id}", response_model=TripOut)
def update_trip(trip_id: str, data: TripUpdateIn, user: CurrentUser, db: DbSession) -> TripOut:
    return service.to_out(db, service.update(db, user.id, trip_id, data), user.id)


@router.delete("/{trip_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_trip(
    trip_id: str,
    user: CurrentUser,
    db: DbSession,
    storage: Annotated[LocalStorage, Depends(get_storage)],
) -> None:
    service.delete(db, user.id, trip_id, storage)


Storage = Annotated[LocalStorage, Depends(get_storage)]


@router.put("/{trip_id}/cover", response_model=TripOut)
async def set_cover(
    trip_id: str,
    user: CurrentUser,
    db: DbSession,
    storage: Storage,
    file: Annotated[UploadFile, File(description="JPEG or PNG, up to 10 MB")],
) -> TripOut:
    """The traveller's own cover photo instead of the destination's: checked like every
    upload, then resized (1920 px wide at most)."""
    service.get_own(db, user.id, trip_id)  # before reading the file
    check_rate(user.id)
    data, _ = await read_upload(file, {"jpg", "png"}, COVER_MAX_BYTES)
    image = await run_in_threadpool(cover_image, data)
    trip = service.set_cover(db, storage, user.id, trip_id, image)
    audit("trip.cover_upload", user.id, trip=trip_id)
    return service.to_out(db, trip, user.id)


@router.delete("/{trip_id}/cover", response_model=TripOut)
def remove_cover(trip_id: str, user: CurrentUser, db: DbSession, storage: Storage) -> TripOut:
    """Back to the destination's default photo."""
    return service.to_out(db, service.remove_cover(db, storage, user.id, trip_id), user.id)


@router.get("/{trip_id}/cover", response_class=Response)
def cover(trip_id: str, user: CurrentUser, db: DbSession, storage: Storage) -> Response:
    """A trip's cover photo, for anyone who may see the trip (its URL carries a version)."""
    trip, _ = people.trip_by_id(db, user, trip_id)
    data = storage.read(trip.cover_key) if trip.cover_key else None
    if data is None:
        raise ApiError(404, "no_cover", "This trip has no cover photo.")
    return file_response(data, "jpg")
