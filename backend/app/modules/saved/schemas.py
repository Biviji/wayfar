from datetime import datetime

from pydantic import BaseModel


class SavedVisaOut(BaseModel):
    """Entry rule for the saver's own main passport (unconfirmed unless verified)."""

    passport: str
    status: str | None
    max_stay_days: int | None
    verified: bool


class SavedDestinationOut(BaseModel):
    code: str
    name: str
    saved_at: datetime
    visa: SavedVisaOut | None  # None until the travel profile has a passport
    trip_id: str | None  # your next trip there, if you planned one
