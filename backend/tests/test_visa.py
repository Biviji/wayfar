from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.core.db import SessionLocal
from app.modules.visa.importer import import_visa_data
from app.modules.visa.models import VisaRule
from app.modules.visa.service import trip_fit


@pytest.fixture(autouse=True)
def visa_data(fresh_db: None) -> Iterator[None]:
    # A few passports keep the import fast; the importer itself is the real one.
    with SessionLocal() as db:
        import_visa_data(db, passports={"RU", "DE", "IN", "US"})
    yield


def check(client: TestClient, query: str) -> dict:
    res = client.get(f"/visa/check?{query}")
    assert res.status_code == 200, res.text
    return res.json()


def test_verified_rule_with_official_source(client: TestClient) -> None:
    body = check(client, "passport=IN&destination=TH&days=20")
    rule = body["rule"]
    assert body["passport"] == {"code": "IN", "name": "India"}
    assert body["destination"] == {"code": "TH", "name": "Thailand"}
    assert rule["status"] == "visa_free"
    assert rule["verified"] is True
    assert rule["max_stay_days"] == 30
    assert rule["source"]["url"].startswith("https://")
    assert any("TDAC" in c for c in rule["conditions"])
    assert body["policy_summary"]
    assert body["trip"] == {"days": 20, "fit": "fits"}


def test_unverified_rule_is_marked_as_such(client: TestClient) -> None:
    # no official rule could be read for Tuvalu: kept, but shown as unconfirmed
    rule = check(client, "passport=RU&destination=TV")["rule"]
    assert rule["verified"] is False
    assert rule["notes"]


def test_authorization_details(client: TestClient) -> None:
    rule = check(client, "passport=DE&destination=US&days=10")["rule"]
    assert rule["status"] == "eta"
    assert rule["authorization"]["name"] == "ESTA"
    assert rule["authorization"]["fee"]


def test_codes_are_case_insensitive(client: TestClient) -> None:
    assert check(client, "passport=ru&destination=th")["destination"]["code"] == "TH"


def test_no_rule_returns_no_data(client: TestClient) -> None:
    # GB passports weren't imported in this test, so there is no rule
    body = check(client, "passport=GB&destination=TH")
    assert body["rule"] is None
    assert body["trip"]["fit"] == "unknown"


@pytest.mark.parametrize(
    ("query", "errors"),
    [
        ("passport=XX&destination=TH", {"passport": "Choose a country from the list"}),
        ("passport=RU&destination=ZZ", {"destination": "Choose a country from the list"}),
        ("passport=RU&destination=TH&days=0", {"days": "Enter a stay between 1 and 365 days"}),
        ("passport=RU&destination=TH&days=366", {"days": "Enter a stay between 1 and 365 days"}),
    ],
)
def test_check_validates_input(client: TestClient, query: str, errors: dict) -> None:
    res = client.get(f"/visa/check?{query}")
    assert res.status_code == 422
    assert res.json()["errors"] == errors


def _rule(status: str, max_stay: int | None) -> VisaRule:
    return VisaRule(status=status, max_stay_days=max_stay)


@pytest.mark.parametrize(
    ("status", "max_stay", "days", "fit"),
    [
        ("visa_free", 30, 30, "fits"),
        ("visa_free", 30, 31, "too_long"),
        ("evisa", 90, 15, "fits"),
        ("visa_on_arrival", None, 15, "unknown"),
        ("visa_required", None, 15, "not_applicable"),
        ("no_admission", None, 5, "not_applicable"),
        ("own_country", None, 400, "fits"),
        ("visa_free", 30, None, "unknown"),
    ],
)
def test_trip_fit(status: str, max_stay: int | None, days: int | None, fit: str) -> None:
    assert trip_fit(_rule(status, max_stay), days) == fit


def test_full_import_counts() -> None:
    with SessionLocal() as db:
        assert import_visa_data(db) == 39_601


def test_destinations_for_passport(client: TestClient) -> None:
    res = client.get("/visa/passports/ru/destinations")
    assert res.status_code == 200
    rows = {r["code"]: r for r in res.json()}
    assert len(rows) == 199
    assert rows["TH"] == {
        "code": "TH",
        "name": "Thailand",
        "status": "visa_free",
        "max_stay_days": 30,
        "verified": True,
    }
    assert rows["TV"]["verified"] is False
    assert rows["RU"]["status"] == "own_country"


def test_destinations_without_data(client: TestClient) -> None:
    rows = client.get("/visa/passports/GB/destinations").json()
    assert all(r["status"] is None for r in rows)


def test_destinations_unknown_passport(client: TestClient) -> None:
    assert client.get("/visa/passports/XX/destinations").status_code == 404


def test_public_country_data_can_be_cached_but_accounts_cannot(client: TestClient) -> None:
    assert client.get("/visa/countries").headers["cache-control"] == "public, max-age=86400"
    res = client.get("/visa/passports/DE/destinations")
    assert res.headers["cache-control"] == "public, max-age=300"
    # anything tied to the session stays out of shared caches
    assert client.get("/auth/me").headers["cache-control"] == "private, no-store"


def test_how_to_apply_and_forms(client: TestClient) -> None:
    # a visa: where to apply, the documents and the steps
    auth = check(client, "passport=RU&destination=JP")["rule"]["authorization"]
    assert auth["where"]
    assert auth["documents"] and auth["steps"]
    # a form filled in before arriving, with its official link
    forms = check(client, "passport=RU&destination=MY")["rule"]["forms"]
    assert forms[0]["name"].startswith("Malaysia Digital Arrival Card")
    assert forms[0]["url"].startswith("https://")
    assert forms[0]["fee"] is None
