"""Saved destinations. Places and activities join once there is a place catalogue."""

from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.modules.profile import service as profile
from app.modules.saved.models import SavedDestination
from app.modules.saved.schemas import SavedDestinationOut, SavedVisaOut
from app.modules.trips import service as trips
from app.modules.visa import service as visa


def _check(code: str) -> str:
    code = code.strip().upper()
    if not visa.is_country(code):
        raise ApiError(404, "unknown_country", "We don't know this country.")
    return code


def destinations(db: Session, user_id: str) -> list[SavedDestinationOut]:
    rows = list(
        db.scalars(
            select(SavedDestination)
            .where(SavedDestination.user_id == user_id)
            .order_by(SavedDestination.created_at.desc())
        )
    )
    travel = profile.get(db, user_id)
    passport = travel.citizenships[0] if travel and travel.citizenships else None
    rules = visa.rules_for_passport(db, passport) if passport else {}
    planned: dict[str, str] = {}
    for t in trips.mine(db, user_id):  # soonest first, so the first one wins
        if trips.state(t) != "past":
            planned.setdefault(t.destination, t.id)
    names = visa.countries()
    out = []
    for r in rows:
        rule = rules.get(r.country)
        out.append(
            SavedDestinationOut(
                code=r.country,
                name=names.get(r.country, r.country),
                saved_at=r.created_at,
                visa=SavedVisaOut(
                    passport=passport,
                    status=rule.status if rule else None,
                    max_stay_days=rule.max_stay_days if rule else None,
                    verified=bool(rule and rule.verified),
                )
                if passport
                else None,
                trip_id=planned.get(r.country),
            )
        )
    return out


def save(db: Session, user_id: str, code: str) -> None:
    code = _check(code)
    if db.get(SavedDestination, (user_id, code)) is None:
        db.add(SavedDestination(user_id=user_id, country=code))
        try:
            db.commit()
        except IntegrityError:  # saved twice at once
            db.rollback()


def unsave(db: Session, user_id: str, code: str) -> None:
    db.execute(
        delete(SavedDestination).where(
            SavedDestination.user_id == user_id, SavedDestination.country == code.upper()
        )
    )
    db.commit()
