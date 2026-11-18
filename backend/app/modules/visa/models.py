from datetime import date
from typing import Any

from sqlalchemy import JSON, Boolean, Date, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base

STATUSES = (
    "own_country",
    "free_movement",
    "visa_free",
    "visa_on_arrival",
    "eta",
    "evisa",
    "visa_required",
    "no_admission",
)


class VisaRule(Base):
    """Entry rule for one passport → destination pair (imported from data/wayfar-visa.sqlite)."""

    __tablename__ = "visa_rules"

    passport: Mapped[str] = mapped_column(String(2), primary_key=True)
    destination: Mapped[str] = mapped_column(String(2), primary_key=True, index=True)
    status: Mapped[str] = mapped_column(String(20))
    max_stay_days: Mapped[int | None] = mapped_column(Integer)
    stay_rule: Mapped[str | None] = mapped_column(Text)
    conditions: Mapped[list[str]] = mapped_column(JSON, default=list)
    exceptions: Mapped[list[str]] = mapped_column(JSON, default=list)
    # {name, url, fee?, processing?, where?, documents?, steps?}: the visa or permit to get first
    authorization: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    # forms to fill in before arriving: [{name, url, when?, fee?}] (arrival cards, declarations)
    forms: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)
    notes: Mapped[str | None] = mapped_column(Text)
    # True only when checked against the destination's official source
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    source_name: Mapped[str] = mapped_column(Text)
    source_url: Mapped[str] = mapped_column(Text)
    last_checked: Mapped[date] = mapped_column(Date)
    next_check_due: Mapped[date | None] = mapped_column(Date)


class DestinationPolicy(Base):
    """Official policy summary for destinations whose rules have been reviewed."""

    __tablename__ = "visa_destination_policies"

    destination: Mapped[str] = mapped_column(String(2), primary_key=True)
    source_name: Mapped[str] = mapped_column(Text)
    source_url: Mapped[str] = mapped_column(Text)
    last_checked: Mapped[date] = mapped_column(Date)
    next_check_due: Mapped[date | None] = mapped_column(Date)
    summary: Mapped[str | None] = mapped_column(Text)
