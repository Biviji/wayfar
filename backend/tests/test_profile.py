from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from .conftest import register, register_verified


def future(days: int) -> str:
    return (date.today() + timedelta(days=days)).isoformat()


def valid_profile() -> dict:
    return {
        "citizenships": ["RU"],
        "passport_expiry": future(5 * 365),
        "date_of_birth": "2003-06-04",
        "residence": "MY",
        "home_airport": "Kuala Lumpur (KUL)",
        "currency": "MYR",
    }


def test_save_and_read_travel_profile(client: TestClient) -> None:
    register_verified(client)
    assert client.get("/profile/travel").status_code == 404
    res = client.put("/profile/travel", json=valid_profile())
    assert res.status_code == 200, res.text
    assert client.get("/profile/travel").json()["citizenships"] == ["RU"]


def test_only_required_fields(client: TestClient) -> None:
    register_verified(client)
    body = {
        "citizenships": ["ru"],
        "passport_expiry": future(400),
        "residence": "",
        "currency": " ",
    }
    res = client.put("/profile/travel", json=body)
    assert res.status_code == 200, res.text
    assert res.json()["citizenships"] == ["RU"]
    assert res.json()["residence"] is None


@pytest.mark.parametrize(
    ("field", "value", "message"),
    [
        ("citizenships", [], "Choose the country that issued your passport"),
        ("citizenships", ["XX"], "Choose a country from the list"),
        ("citizenships", ["RU", "RU"], "Each citizenship can be added once"),
        ("citizenships", ["RU", "DE", "FR", "IT"], "Add up to 3 citizenships"),
        (
            "passport_expiry",
            date.today().isoformat(),
            "This passport has expired. Enter the expiry date of a valid passport",
        ),
        (
            "passport_expiry",
            future(16 * 366),
            "Check the year: passports are valid for up to 15 years",
        ),
        ("date_of_birth", future(1), "Enter a date in the past"),
        ("date_of_birth", "1850-01-01", "Check the year"),
        ("residence", "ZZ", "Choose a country from the list"),
        ("currency", "XYZ", "Choose a currency from the list"),
        ("home_airport", "x" * 61, "Use 60 characters or fewer"),
    ],
)
def test_profile_rejects_invalid_field(
    client: TestClient, field: str, value: object, message: str
) -> None:
    register_verified(client)
    res = client.put("/profile/travel", json={**valid_profile(), field: value})
    assert res.status_code == 422
    assert res.json()["errors"] == {field: message}


def test_profile_requires_passport_fields(client: TestClient) -> None:
    register_verified(client)
    res = client.put("/profile/travel", json={})
    assert res.status_code == 422
    assert set(res.json()["errors"]) == {"citizenships", "passport_expiry"}


def test_profile_needs_verified_email(client: TestClient) -> None:
    register(client)
    res = client.put("/profile/travel", json=valid_profile())
    assert res.status_code == 403


def test_profile_needs_login(client: TestClient) -> None:
    assert client.put("/profile/travel", json=valid_profile()).status_code == 401


def test_country_and_currency_lists(client: TestClient) -> None:
    countries = client.get("/visa/countries").json()
    assert len(countries) == 199
    assert {"code": "RU", "name": "Russia"} in countries
    assert {"code": "MYR", "name": "Ringgit"} in client.get("/profile/currencies").json()


def test_onboarding_step_moves_forward(client: TestClient) -> None:
    assert register(client)["onboarding"] == "verify_email"
    client.post("/auth/logout")
    client.post(
        "/auth/register",
        json={
            "name": "Ann Lee",
            "email": "ann@example.com",
            "password": "travel2026",
            "accept_terms": True,
        },
    )
    from .conftest import code_from_mail

    verified = client.post(
        "/auth/verify-email", json={"code": code_from_mail("ann@example.com")}
    ).json()
    assert verified["onboarding"] == "travel_profile"
    client.put("/profile/travel", json=valid_profile())
    assert client.get("/auth/me").json()["onboarding"] == "done"
