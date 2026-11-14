from fastapi import APIRouter, status

from app.core.db import DbSession
from app.modules.auth.router import CurrentUser
from app.modules.itinerary import service
from app.modules.itinerary.schemas import ItemIn, ItemOut, ItemUpdateIn, ReorderIn

router = APIRouter(prefix="/trips/{trip_id}/items", tags=["itinerary"])


@router.get("", response_model=list[ItemOut])
def list_items(trip_id: str, user: CurrentUser, db: DbSession) -> list[ItemOut]:
    return [service.to_out(i) for i in service.for_trip(db, user.id, trip_id)]


@router.post("", response_model=ItemOut, status_code=status.HTTP_201_CREATED)
def create_item(trip_id: str, data: ItemIn, user: CurrentUser, db: DbSession) -> ItemOut:
    return service.to_out(service.create(db, user.id, trip_id, data))


@router.post("/reorder", response_model=list[ItemOut])
def reorder_items(trip_id: str, data: ReorderIn, user: CurrentUser, db: DbSession) -> list[ItemOut]:
    """Put a day's activities in a new order: they move through the day's time slots."""
    return [service.to_out(i) for i in service.reorder(db, user.id, trip_id, data)]


@router.patch("/{item_id}", response_model=ItemOut)
def update_item(
    trip_id: str, item_id: str, data: ItemUpdateIn, user: CurrentUser, db: DbSession
) -> ItemOut:
    return service.to_out(service.update(db, user.id, trip_id, item_id, data))


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(trip_id: str, item_id: str, user: CurrentUser, db: DbSession) -> None:
    service.delete(db, user.id, trip_id, item_id)
