from fastapi import APIRouter, status

from app.core.db import DbSession
from app.modules.auth.router import CurrentUser
from app.modules.saved import service
from app.modules.saved.schemas import SavedDestinationOut

router = APIRouter(prefix="/saved", tags=["saved"])


@router.get("/destinations", response_model=list[SavedDestinationOut])
def saved_destinations(user: CurrentUser, db: DbSession) -> list[SavedDestinationOut]:
    return service.destinations(db, user.id)


@router.put("/destinations/{code}", status_code=status.HTTP_204_NO_CONTENT)
def save_destination(code: str, user: CurrentUser, db: DbSession) -> None:
    service.save(db, user.id, code)


@router.delete("/destinations/{code}", status_code=status.HTTP_204_NO_CONTENT)
def unsave_destination(code: str, user: CurrentUser, db: DbSession) -> None:
    service.unsave(db, user.id, code)
