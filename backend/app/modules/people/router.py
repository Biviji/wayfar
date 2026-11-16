from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from fastapi.responses import Response
from starlette.concurrency import run_in_threadpool

from app.core.audit import audit
from app.core.db import DbSession
from app.core.errors import ApiError
from app.core.storage import LocalStorage, file_response, get_storage
from app.core.uploads import AVATAR_MAX_BYTES, check_rate, read_upload, square_avatar
from app.modules.auth.router import CurrentUser
from app.modules.people import service
from app.modules.people.schemas import (
    FeedItemOut,
    PeoplePage,
    PersonOut,
    ProfileCountriesOut,
    ProfileOut,
    ProfileTripsOut,
    ProfileUpdateIn,
)
from app.modules.trips.schemas import TripOut

# Every route needs a logged-in traveller: profiles aren't open to the whole internet.
router = APIRouter(prefix="/people", tags=["people"])

StorageDep = Annotated[LocalStorage, Depends(get_storage)]


@router.get("/me", response_model=ProfileOut)
def my_profile(user: CurrentUser, db: DbSession) -> ProfileOut:
    return service.profile_out(db, user, service.ensure(db, user))


@router.patch("/me", response_model=ProfileOut)
def update_my_profile(data: ProfileUpdateIn, user: CurrentUser, db: DbSession) -> ProfileOut:
    return service.profile_out(db, user, service.update(db, user, data))


@router.get("/search", response_model=list[PersonOut])
def search(
    user: CurrentUser, db: DbSession, q: Annotated[str, Query(max_length=60)] = ""
) -> list[PersonOut]:
    return service.search(db, user, q)


@router.get("/me/feed", response_model=list[FeedItemOut])
def feed(user: CurrentUser, db: DbSession) -> list[FeedItemOut]:
    return service.feed(db, user)


@router.delete("/me/followers/{username}", status_code=status.HTTP_204_NO_CONTENT)
def remove_follower(username: str, user: CurrentUser, db: DbSession) -> None:
    service.remove_follower(db, user, username)


@router.put("/me/avatar", response_model=ProfileOut)
async def set_avatar(
    user: CurrentUser,
    db: DbSession,
    storage: StorageDep,
    file: Annotated[UploadFile, File(description="JPEG or PNG, up to 5 MB")],
) -> ProfileOut:
    """A new profile photo: checked like every upload, then cropped square (400 px)."""
    check_rate(user.id)
    data, _ = await read_upload(file, {"jpg", "png"}, AVATAR_MAX_BYTES)
    image = await run_in_threadpool(square_avatar, data)
    profile = service.set_avatar(db, storage, user, image)
    audit("avatar.upload", user.id)
    return service.profile_out(db, user, profile)


@router.delete("/me/avatar", response_model=ProfileOut)
def remove_avatar(user: CurrentUser, db: DbSession, storage: StorageDep) -> ProfileOut:
    return service.profile_out(db, user, service.remove_avatar(db, storage, user))


@router.get("/{username}/avatar", response_class=Response)
def avatar(username: str, user: CurrentUser, db: DbSession, storage: StorageDep) -> Response:
    """Someone's profile photo (its URL carries a version, so it can be cached)."""
    data = service.avatar_of(db, storage, username)
    if data is None:
        raise ApiError(404, "no_avatar", "This traveller has no profile photo.")
    return file_response(data, "jpg")


@router.get("/{username}", response_model=ProfileOut)
def profile(username: str, user: CurrentUser, db: DbSession) -> ProfileOut:
    return service.profile_out(db, user, service.by_username(db, username))


@router.put("/{username}/follow", response_model=ProfileOut)
def follow(username: str, user: CurrentUser, db: DbSession) -> ProfileOut:
    return service.profile_out(db, user, service.follow(db, user, username))


@router.delete("/{username}/follow", response_model=ProfileOut)
def unfollow(username: str, user: CurrentUser, db: DbSession) -> ProfileOut:
    return service.profile_out(db, user, service.unfollow(db, user, username))


@router.get("/{username}/countries", response_model=ProfileCountriesOut)
def profile_countries(username: str, user: CurrentUser, db: DbSession) -> ProfileCountriesOut:
    """Countries visited and wanted, from the trips this viewer can see."""
    return service.profile_countries(db, user, username)


@router.get("/{username}/trips", response_model=ProfileTripsOut)
def profile_trips(username: str, user: CurrentUser, db: DbSession) -> ProfileTripsOut:
    return service.profile_trips(db, user, username)


@router.get("/{username}/trips/{trip_id}", response_model=TripOut)
def profile_trip(username: str, trip_id: str, user: CurrentUser, db: DbSession) -> TripOut:
    return service.profile_trip(db, user, username, trip_id)


@router.get("/{username}/{kind}", response_model=PeoplePage)
def people(
    username: str,
    kind: Literal["followers", "following"],
    user: CurrentUser,
    db: DbSession,
    q: Annotated[str | None, Query(max_length=60)] = None,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> PeoplePage:
    return service.people(db, user, username, kind, q, offset)
