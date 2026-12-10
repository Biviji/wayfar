from typing import Annotated

from fastapi import APIRouter, Depends, File, Response, UploadFile, status
from fastapi.concurrency import run_in_threadpool

from app.core.audit import audit
from app.core.config import get_settings
from app.core.db import DbSession
from app.core.errors import ApiError
from app.core.rate_limit import hit
from app.core.storage import Storage, file_response, get_storage
from app.core.uploads import COVER_MAX_BYTES, check_rate, cover_image, read_upload
from app.modules.auth.router import CurrentUser
from app.modules.people import service as people
from app.modules.trips import service
from app.modules.trips.schemas import (
    InviteIn,
    InviteInfoOut,
    JoinedOut,
    RoleIn,
    TripIn,
    TripOut,
    TripPeopleOut,
    TripUpdateIn,
)

router = APIRouter(prefix="/trips", tags=["trips"])
invites_router = APIRouter(prefix="/invites", tags=["trips"])


@router.get("", response_model=list[TripOut])
def my_trips(user: CurrentUser, db: DbSession) -> list[TripOut]:
    """Your own trips and the ones you joined as a companion."""
    return [service.to_out(db, t, user.id) for t in service.with_shared(db, user.id)]


@router.post("", response_model=TripOut, status_code=status.HTTP_201_CREATED)
def create_trip(data: TripIn, user: CurrentUser, db: DbSession) -> TripOut:
    return service.to_out(db, service.create(db, user.id, data), user.id)


@router.get("/{trip_id}", response_model=TripOut)
def get_trip(trip_id: str, user: CurrentUser, db: DbSession) -> TripOut:
    return service.to_out(db, service.get_shared(db, user.id, trip_id), user.id)


@router.patch("/{trip_id}", response_model=TripOut)
def update_trip(trip_id: str, data: TripUpdateIn, user: CurrentUser, db: DbSession) -> TripOut:
    return service.to_out(db, service.update(db, user.id, trip_id, data), user.id)


@router.delete("/{trip_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_trip(
    trip_id: str,
    user: CurrentUser,
    db: DbSession,
    storage: Annotated[Storage, Depends(get_storage)],
) -> None:
    service.delete(db, user.id, trip_id, storage)


StorageDep = Annotated[Storage, Depends(get_storage)]


@router.put("/{trip_id}/cover", response_model=TripOut)
async def set_cover(
    trip_id: str,
    user: CurrentUser,
    db: DbSession,
    storage: StorageDep,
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
def remove_cover(trip_id: str, user: CurrentUser, db: DbSession, storage: StorageDep) -> TripOut:
    """Back to the destination's default photo."""
    return service.to_out(db, service.remove_cover(db, storage, user.id, trip_id), user.id)


@router.get("/{trip_id}/cover", response_class=Response)
def cover(trip_id: str, user: CurrentUser, db: DbSession, storage: StorageDep) -> Response:
    """A trip's cover photo, for anyone who may see the trip (its URL carries a version)."""
    try:
        trip = service.get_shared(db, user.id, trip_id)
    except ApiError:
        trip, _ = people.trip_by_id(db, user, trip_id)
    data = storage.read(trip.cover_key) if trip.cover_key else None
    if data is None:
        raise ApiError(404, "no_cover", "This trip has no cover photo.")
    return file_response(data, "jpg")


# ---------------- companions ----------------


@router.get("/{trip_id}/people", response_model=TripPeopleOut)
def trip_people(trip_id: str, user: CurrentUser, db: DbSession) -> TripPeopleOut:
    """Everyone with access to the trip, and (for the owner) the invites not answered yet."""
    return service.people(db, user.id, trip_id)


@router.post("/{trip_id}/invites", response_model=TripPeopleOut, status_code=201)
def invite(trip_id: str, data: InviteIn, user: CurrentUser, db: DbSession) -> TripPeopleOut:
    """Emails an invite link (the owner only). Inviting an address again sends a new link."""
    hit("invite", user.id, 20, 24 * 3600)  # each one is an email to someone else
    link = service.invite(db, user, trip_id, data)
    audit("trip.invite", user.id, trip=trip_id, role=data.role)
    out = service.people(db, user.id, trip_id)
    if not get_settings().sends_email:
        out.invite_link = link
    return out


@router.patch("/{trip_id}/invites/{invite_id}", response_model=TripPeopleOut)
def invite_role(
    trip_id: str, invite_id: str, data: RoleIn, user: CurrentUser, db: DbSession
) -> TripPeopleOut:
    service.set_invite_role(db, user.id, trip_id, invite_id, data.role)
    return service.people(db, user.id, trip_id)


@router.delete("/{trip_id}/invites/{invite_id}", response_model=TripPeopleOut)
def cancel_invite(trip_id: str, invite_id: str, user: CurrentUser, db: DbSession) -> TripPeopleOut:
    service.cancel_invite(db, user.id, trip_id, invite_id)
    return service.people(db, user.id, trip_id)


@router.patch("/{trip_id}/people/{user_id}", response_model=TripPeopleOut)
def companion_role(
    trip_id: str, user_id: str, data: RoleIn, user: CurrentUser, db: DbSession
) -> TripPeopleOut:
    service.set_member_role(db, user.id, trip_id, user_id, data.role)
    return service.people(db, user.id, trip_id)


@router.delete("/{trip_id}/people/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_companion(trip_id: str, user_id: str, user: CurrentUser, db: DbSession) -> None:
    """The owner removes a companion; a companion removes themselves to leave the trip."""
    service.remove_member(db, user.id, trip_id, user_id)
    audit("trip.companion_remove", user.id, trip=trip_id)


@invites_router.get("/{invite_token}", response_model=InviteInfoOut)
def invite_info(invite_token: str, db: DbSession) -> InviteInfoOut:
    """What an invite link shows, before logging in (the token itself is the secret)."""
    return service.invite_info(db, invite_token)


@invites_router.post("/{invite_token}/accept", response_model=JoinedOut)
def accept_invite(invite_token: str, user: CurrentUser, db: DbSession) -> JoinedOut:
    trip = service.accept_invite(db, user, invite_token)
    audit("trip.invite_accept", user.id, trip=trip.id)
    return JoinedOut(trip_id=trip.id)


@invites_router.post("/{invite_token}/decline", status_code=status.HTTP_204_NO_CONTENT)
def decline_invite(invite_token: str, db: DbSession) -> None:
    service.decline_invite(db, invite_token)
