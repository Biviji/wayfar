from datetime import date
from typing import Literal

from pydantic import BaseModel

VisaStatus = Literal[
    "own_country",
    "free_movement",
    "visa_free",
    "visa_on_arrival",
    "eta",
    "evisa",
    "visa_required",
    "no_admission",
]


class CountryOut(BaseModel):
    code: str
    name: str


class AuthorizationOut(BaseModel):
    """The permit to get before travel: ESTA, UK ETA, e-Visa portal, Schengen visa…"""

    name: str
    url: str | None = None
    fee: str | None = None
    processing: str | None = None
    # where to apply (embassy, visa centre, online portal) and what it takes
    where: str | None = None
    documents: list[str] = []
    steps: list[str] = []


class FormOut(BaseModel):
    """A form to fill in before arriving: arrival card, customs or health declaration."""

    name: str
    url: str | None = None
    when: str | None = None  # "within 3 days before arrival"
    fee: str | None = None  # None = free


class SourceOut(BaseModel):
    name: str
    url: str


class VisaRuleOut(BaseModel):
    status: VisaStatus
    # True only when checked against the destination's official source.
    # False → show the result as unconfirmed and ask people to confirm with the embassy.
    verified: bool
    max_stay_days: int | None
    stay_rule: str | None
    conditions: list[str]
    exceptions: list[str]
    authorization: AuthorizationOut | None
    forms: list[FormOut] = []
    notes: str | None
    source: SourceOut
    last_checked: date
    next_check_due: date | None


class StayFitOut(BaseModel):
    days: int | None
    # fits / too_long: compared with max_stay_days; not_applicable: a visa is needed anyway
    fit: Literal["fits", "too_long", "unknown", "not_applicable"]


class VisaCheckOut(BaseModel):
    passport: CountryOut
    destination: CountryOut
    # None when we have no rule for this pair ("We don't have visa data for this destination")
    rule: VisaRuleOut | None
    # Official summary for destinations whose whole policy has been reviewed
    policy_summary: str | None
    trip: StayFitOut


class DestinationStatusOut(BaseModel):
    """One line in the country picker: the short answer for a destination."""

    code: str
    name: str
    status: VisaStatus | None
    max_stay_days: int | None
    verified: bool
