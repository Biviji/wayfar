from datetime import date
from typing import Annotated

from pydantic import AfterValidator, BaseModel, BeforeValidator, field_validator

from app.modules.visa import service as visa

# Currencies offered in the travel profile (ISO 4217).
CURRENCIES = {
    "USD": "US Dollar", "EUR": "Euro", "GBP": "Pound Sterling", "JPY": "Yen", "CNY": "Yuan",
    "MYR": "Ringgit", "SGD": "Singapore Dollar", "THB": "Baht", "IDR": "Rupiah", "VND": "Dong",
    "INR": "Indian Rupee", "AUD": "Australian Dollar", "CAD": "Canadian Dollar",
    "CHF": "Swiss Franc", "RUB": "Russian Ruble", "TRY": "Turkish Lira", "AED": "UAE Dirham",
    "KRW": "Won", "BRL": "Real", "MXN": "Mexican Peso", "ZAR": "Rand", "SEK": "Swedish Krona",
    "NOK": "Norwegian Krone", "DKK": "Danish Krone", "PLN": "Zloty", "CZK": "Czech Koruna",
    "HKD": "Hong Kong Dollar", "NZD": "New Zealand Dollar", "PHP": "Philippine Peso",
    "KZT": "Tenge", "GEL": "Lari", "ILS": "New Shekel", "EGP": "Egyptian Pound",
}  # fmt: skip


def _blank_to_none(v: object) -> object:
    if isinstance(v, str):
        v = v.strip()
        return v or None
    return v


OptionalText = Annotated[str | None, BeforeValidator(_blank_to_none)]


def _country(v: str | None) -> str | None:
    if v is not None and not visa.is_country(v):
        raise ValueError("Choose a country from the list")
    return v


def _currency(v: str | None) -> str | None:
    if v is not None and v not in CURRENCIES:
        raise ValueError("Choose a currency from the list")
    return v


def _airport(v: str | None) -> str | None:
    if v is not None and len(v) > 60:
        raise ValueError("Use 60 characters or fewer")
    return v


class TravelProfileIn(BaseModel):
    citizenships: list[str]
    passport_expiry: date
    date_of_birth: date | None = None
    residence: Annotated[OptionalText, AfterValidator(_country)] = None
    home_airport: Annotated[OptionalText, AfterValidator(_airport)] = None
    currency: Annotated[OptionalText, AfterValidator(_currency)] = None

    @field_validator("citizenships")
    @classmethod
    def _citizenships(cls, v: list[str]) -> list[str]:
        v = [c.strip().upper() for c in v if c and c.strip()]
        if not v:
            raise ValueError("Choose the country that issued your passport")
        if len(v) > 3:
            raise ValueError("Add up to 3 citizenships")
        if len(set(v)) != len(v):
            raise ValueError("Each citizenship can be added once")
        if not all(visa.is_country(c) for c in v):
            raise ValueError("Choose a country from the list")
        return v

    @field_validator("passport_expiry")
    @classmethod
    def _expiry(cls, v: date) -> date:
        today = date.today()
        if v <= today:
            raise ValueError("This passport has expired. Enter the expiry date of a valid passport")
        if v.year > today.year + 15:
            raise ValueError("Check the year: passports are valid for up to 15 years")
        return v

    @field_validator("date_of_birth")
    @classmethod
    def _dob(cls, v: date | None) -> date | None:
        if v is None:
            return v
        if v >= date.today():
            raise ValueError("Enter a date in the past")
        if v.year < 1900:
            raise ValueError("Check the year")
        return v


class TravelProfileOut(BaseModel):
    citizenships: list[str]
    passport_expiry: date
    date_of_birth: date | None
    residence: str | None
    home_airport: str | None
    currency: str | None


class CurrencyOut(BaseModel):
    code: str
    name: str
