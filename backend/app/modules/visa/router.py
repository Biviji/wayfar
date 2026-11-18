from typing import Annotated

from fastapi import APIRouter, Query, Response

from app.core.db import DbSession
from app.core.errors import ApiError
from app.modules.visa import service
from app.modules.visa.models import VisaRule
from app.modules.visa.schemas import (
    AuthorizationOut,
    CountryOut,
    DestinationStatusOut,
    FormOut,
    SourceOut,
    StayFitOut,
    VisaCheckOut,
    VisaRuleOut,
)

router = APIRouter(prefix="/visa", tags=["visa"])


@router.get("/countries", response_model=list[CountryOut])
def list_countries(response: Response) -> list[CountryOut]:
    # the same for everyone and fixed between data releases: let the browser keep it a day
    response.headers["Cache-Control"] = "public, max-age=86400"
    return [CountryOut(code=c, name=n) for c, n in service.countries().items()]


def _rule_out(rule: VisaRule) -> VisaRuleOut:
    auth = rule.authorization
    return VisaRuleOut(
        status=rule.status,
        verified=rule.verified,
        max_stay_days=rule.max_stay_days,
        stay_rule=rule.stay_rule,
        conditions=rule.conditions or [],
        exceptions=rule.exceptions or [],
        authorization=AuthorizationOut(**auth) if auth and auth.get("name") else None,
        forms=[FormOut(**f) for f in rule.forms or [] if f.get("name")],
        notes=rule.notes,
        source=SourceOut(name=rule.source_name, url=rule.source_url),
        last_checked=rule.last_checked,
        next_check_due=rule.next_check_due,
    )


@router.get("/passports/{passport}/destinations", response_model=list[DestinationStatusOut])
def destinations(passport: str, db: DbSession, response: Response) -> list[DestinationStatusOut]:
    """Short status for every destination, for one passport (country picker, popular cards)."""
    # public data, but rules can be re-checked at any time: keep browser copies short
    response.headers["Cache-Control"] = "public, max-age=300"
    passport = passport.upper()
    if not service.is_country(passport):
        raise ApiError(
            404,
            "unknown_passport",
            "Choose a country from the list",
            {"passport": "Choose a country from the list"},
        )
    rules = service.rules_for_passport(db, passport)
    out = []
    for code, name in service.countries().items():
        rule = rules.get(code)
        out.append(
            DestinationStatusOut(
                code=code,
                name=name,
                status=rule.status if rule else None,
                max_stay_days=rule.max_stay_days if rule else None,
                verified=bool(rule and rule.verified),
            )
        )
    return out


@router.get("/check", response_model=VisaCheckOut)
def check(
    db: DbSession,
    passport: Annotated[str, Query(min_length=2, max_length=2)],
    destination: Annotated[str, Query(min_length=2, max_length=2)],
    days: Annotated[int | None, Query()] = None,
) -> VisaCheckOut:
    """Entry rules for a passport → destination, and whether a stay of `days` fits.

    Public: visa rules are public information (also used by the SEO visa pages later).
    """
    passport, destination = passport.upper(), destination.upper()
    errors: dict[str, str] = {}
    if not service.is_country(passport):
        errors["passport"] = "Choose a country from the list"
    if not service.is_country(destination):
        errors["destination"] = "Choose a country from the list"
    if days is not None and not 1 <= days <= 365:
        errors["days"] = "Enter a stay between 1 and 365 days"
    if errors:
        n = len(errors)
        raise ApiError(
            422, "validation_error", f"Fix {n} thing{'s' if n > 1 else ''} below.", errors
        )

    names = service.countries()
    rule = service.get_rule(db, passport, destination)
    policy = service.get_policy(db, destination)
    return VisaCheckOut(
        passport=CountryOut(code=passport, name=names[passport]),
        destination=CountryOut(code=destination, name=names[destination]),
        rule=_rule_out(rule) if rule else None,
        policy_summary=policy.summary if policy else None,
        trip=StayFitOut(days=days, fit=service.trip_fit(rule, days)),
    )
