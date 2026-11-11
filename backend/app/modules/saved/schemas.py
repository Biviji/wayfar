from pydantic import BaseModel

from app.core.types import UtcDatetime


class SavedVisaOut(BaseModel):
    """Entry rule for the saver's own main passport (unconfirmed unless verified)."""

    passport: str
    status: str | None
    max_stay_days: int | None
    verified: bool


class SavedDestinationOut(BaseModel):
    code: str
    name: str
    saved_at: UtcDatetime
    visa: SavedVisaOut | None  # None until the travel profile has a passport
    trip_id: str | None  # your next trip there, if you planned one
