from fastapi import APIRouter

from app.core.db import DbSession
from app.core.errors import ApiError
from app.modules.auth.router import CurrentUser
from app.modules.profile import service
from app.modules.profile.schemas import CURRENCIES, CurrencyOut, TravelProfileIn, TravelProfileOut

router = APIRouter(prefix="/profile", tags=["profile"])


@router.get("/travel", response_model=TravelProfileOut)
def get_travel_profile(user: CurrentUser, db: DbSession) -> TravelProfileOut:
    profile = service.get(db, user.id)
    if profile is None:
        raise ApiError(404, "no_travel_profile", "Add your travel documents to finish setting up.")
    return TravelProfileOut.model_validate(profile, from_attributes=True)


@router.put("/travel", response_model=TravelProfileOut)
def save_travel_profile(
    data: TravelProfileIn, user: CurrentUser, db: DbSession
) -> TravelProfileOut:
    if user.email_verified_at is None:
        raise ApiError(
            403, "email_not_verified", "Verify your email before adding travel documents."
        )
    profile = service.save(db, user.id, data)
    return TravelProfileOut.model_validate(profile, from_attributes=True)


@router.get("/currencies", response_model=list[CurrencyOut])
def currencies() -> list[CurrencyOut]:
    return [CurrencyOut(code=c, name=n) for c, n in CURRENCIES.items()]
