from sqlalchemy.orm import Session

from app.modules.profile.models import TravelProfile
from app.modules.profile.schemas import TravelProfileIn


def get(db: Session, user_id: str) -> TravelProfile | None:
    return db.get(TravelProfile, user_id)


def save(db: Session, user_id: str, data: TravelProfileIn) -> TravelProfile:
    profile = db.get(TravelProfile, user_id) or TravelProfile(user_id=user_id)
    for key, value in data.model_dump().items():
        setattr(profile, key, value)
    db.add(profile)
    db.commit()
    return profile
