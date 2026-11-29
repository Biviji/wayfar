from pydantic import BaseModel


class AccountSummaryOut(BaseModel):
    """What deleting the account takes with it (the Delete account dialog)."""

    trips: int  # trips the traveller owns
    shared_trips: int  # of those, the ones with companions: they stay, with a new owner
    documents: int  # uploaded documents in their trips
    followers: int
