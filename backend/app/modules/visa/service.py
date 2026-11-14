"""Visa data: the country list and passport → destination entry rules."""

import json
from functools import lru_cache
from typing import Literal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.modules.visa.models import DestinationPolicy, VisaRule
from app.modules.visa.regions import region_of as region_of


@lru_cache
def countries() -> dict[str, str]:
    """ISO-2 code → English name, sorted by name (199 passports/destinations)."""
    data = json.loads(get_settings().visa_data_file.read_text(encoding="utf-8"))
    pairs = {code: c["name"] for code, c in data["countries"].items()}
    return dict(sorted(pairs.items(), key=lambda kv: kv[1]))


def is_country(code: str) -> bool:
    return code in countries()


def get_rule(db: Session, passport: str, destination: str) -> VisaRule | None:
    return db.get(VisaRule, (passport, destination))


def get_policy(db: Session, destination: str) -> DestinationPolicy | None:
    return db.get(DestinationPolicy, destination)


TripFit = Literal["fits", "too_long", "unknown", "not_applicable"]

# Statuses where you may enter without applying at an embassy, so a stay limit applies.
_STAY_LIMITED = {"visa_free", "visa_on_arrival", "eta", "evisa", "free_movement"}


def trip_fit(rule: VisaRule | None, days: int | None) -> TripFit:
    """Does a stay of `days` fit the rule's limit?"""
    if rule is None or days is None:
        return "unknown"
    if rule.status == "own_country":
        return "fits"
    if rule.status not in _STAY_LIMITED:
        return "not_applicable"  # a visa is needed anyway; its length is set by the visa
    if rule.max_stay_days is None:
        return "unknown"
    return "fits" if days <= rule.max_stay_days else "too_long"


def rules_for_passport(db: Session, passport: str) -> dict[str, VisaRule]:
    """destination → rule, for every destination this passport has a rule for."""
    rows = db.scalars(select(VisaRule).where(VisaRule.passport == passport))
    return {r.destination: r for r in rows}
