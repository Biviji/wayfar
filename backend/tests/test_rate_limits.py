from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.core import rate_limit
from app.core.config import get_settings
from app.main import create_app

from .conftest import PASSWORD, register_verified
from .test_companions import japan


@pytest.fixture(autouse=True)
def limits_on(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    monkeypatch.setattr(get_settings(), "rate_limits", True)
    rate_limit.reset()
    yield
    rate_limit.reset()


def test_password_guessing_from_one_address_is_slowed_down(client: TestClient) -> None:
    for _ in range(20):
        res = client.post("/auth/login", json={"email": "x@example.com", "password": "nope-nope1"})
        assert res.status_code == 401
    res = client.post("/auth/login", json={"email": "x@example.com", "password": "nope-nope1"})
    assert res.status_code == 429
    assert res.json()["type"] == "too_many_requests"
    assert 0 < int(res.headers["Retry-After"]) <= 900
    assert "Try again in" in res.json()["detail"]


def test_password_reset_emails_are_limited_per_address(client: TestClient) -> None:
    codes = [
        client.post("/auth/forgot-password", json={"email": f"a{i}@example.com"}).status_code
        for i in range(11)
    ]
    assert codes == [202] * 10 + [429]


def test_sign_ups_are_limited_per_address(client: TestClient) -> None:
    body = {"name": "Bot", "password": PASSWORD, "accept_terms": True}
    codes = [
        TestClient(client.app)
        .post("/auth/register", json={**body, "email": f"bot{i}@example.com"})
        .status_code
        for i in range(11)
    ]
    assert codes == [201] * 10 + [429]


def test_invites_are_limited_per_account(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    register_verified(client)
    trip = japan(client)
    real_hit = rate_limit.hit
    monkeypatch.setattr("app.modules.trips.router.hit", lambda n, k, limit, s: real_hit(n, k, 3, s))
    codes = [
        client.post(
            f"/trips/{trip}/invites", json={"email": f"f{i}@example.com", "role": "viewer"}
        ).status_code
        for i in range(4)
    ]
    assert codes == [201, 201, 201, 429]


def test_off_outside_production_by_default(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "rate_limits", None)
    client = TestClient(create_app())
    for _ in range(25):
        res = client.post("/auth/login", json={"email": "x@example.com", "password": "nope-nope1"})
        assert res.status_code == 401


def test_api_docs_are_not_published_in_production(monkeypatch: pytest.MonkeyPatch) -> None:
    assert TestClient(create_app()).get("/openapi.json").status_code == 200
    s = get_settings()
    monkeypatch.setattr(s, "env", "prod")
    monkeypatch.setattr(s, "upload_key", "a" * 44)
    monkeypatch.setattr(s, "clamav_host", "clamav")
    monkeypatch.setattr(s, "storage_backend", "s3")
    prod = TestClient(create_app())
    for path in ("/openapi.json", "/docs", "/redoc"):
        assert prod.get(path).status_code == 404
