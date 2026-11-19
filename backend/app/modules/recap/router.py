from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response

from app.core.audit import audit
from app.core.db import DbSession
from app.core.errors import ApiError
from app.core.storage import LocalStorage, file_response, get_storage
from app.modules.auth.router import CurrentUser
from app.modules.recap import service
from app.modules.recap.schemas import (
    ActivityOut,
    CommentIn,
    CommentOut,
    CommentsPage,
    LikesOut,
    RecapOut,
)
from app.modules.trips import service as trips
from app.modules.trips.schemas import TripOut

router = APIRouter(tags=["recap"])

StorageDep = Annotated[LocalStorage, Depends(get_storage)]


@router.get("/feed", response_model=list[ActivityOut])
def feed(user: CurrentUser, db: DbSession) -> list[ActivityOut]:
    """The home feed: journal days and trips shared by the people you follow, newest first."""
    return service.feed(db, user)


@router.get("/people/{username}/trips/{trip_id}/recap", response_model=RecapOut)
def recap(username: str, trip_id: str, user: CurrentUser, db: DbSession) -> RecapOut:
    """Someone's trip: the route, places, the published journal, likes and comment count."""
    return service.recap(db, user, username, trip_id)


@router.get("/people/{username}/trips/{trip_id}/photos/{photo_id}", response_class=Response)
def photo(
    username: str,
    trip_id: str,
    photo_id: str,
    user: CurrentUser,
    db: DbSession,
    storage: StorageDep,
) -> Response:
    data, kind = service.photo_file(db, storage, user, username, trip_id, photo_id)
    if data is None:
        raise ApiError(404, "file_missing", "This photo isn't available any more.")
    audit("photo.view", user.id, trip=trip_id, photo=photo_id)
    return file_response(data, kind)


@router.put("/trips/{trip_id}/recap", response_model=TripOut)
def publish(trip_id: str, user: CurrentUser, db: DbSession) -> TripOut:
    """Shares the journal as the trip's recap (with whoever may see the trip)."""
    return trips.to_out(db, trips.set_published(db, user.id, trip_id, True), user.id)


@router.delete("/trips/{trip_id}/recap", response_model=TripOut)
def unpublish(trip_id: str, user: CurrentUser, db: DbSession) -> TripOut:
    return trips.to_out(db, trips.set_published(db, user.id, trip_id, False), user.id)


@router.put("/trips/{trip_id}/like", response_model=LikesOut)
def like(trip_id: str, user: CurrentUser, db: DbSession) -> LikesOut:
    return service.like(db, user, trip_id, True)


@router.delete("/trips/{trip_id}/like", response_model=LikesOut)
def unlike(trip_id: str, user: CurrentUser, db: DbSession) -> LikesOut:
    return service.like(db, user, trip_id, False)


@router.get("/trips/{trip_id}/comments", response_model=CommentsPage)
def comments(
    trip_id: str,
    user: CurrentUser,
    db: DbSession,
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=50)] = service.COMMENTS_PAGE,
) -> CommentsPage:
    return service.comments(db, user, trip_id, offset, limit)


@router.post("/trips/{trip_id}/comments", response_model=CommentOut, status_code=201)
def add_comment(trip_id: str, data: CommentIn, user: CurrentUser, db: DbSession) -> CommentOut:
    return service.add_comment(db, user, trip_id, data)


@router.delete("/trips/{trip_id}/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_comment(trip_id: str, comment_id: str, user: CurrentUser, db: DbSession) -> None:
    service.delete_comment(db, user, trip_id, comment_id)


@router.post("/trips/{trip_id}/copy", response_model=TripOut, status_code=201)
def copy(trip_id: str, user: CurrentUser, db: DbSession) -> TripOut:
    """A draft of yours with this trip's places; choose dates in the trip flow."""
    return trips.to_out(db, service.copy(db, user, trip_id), user.id)
