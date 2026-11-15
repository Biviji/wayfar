from typing import Annotated

from fastapi import APIRouter, Depends, status

from app.core.db import DbSession
from app.core.storage import LocalStorage, get_storage
from app.modules.auth.router import CurrentUser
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
