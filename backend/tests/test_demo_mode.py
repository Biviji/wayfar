"""A live demo on free hosting (DEMO_MODE): no email provider and no virus scanner."""

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.core.config import Settings, get_settings
from app.core.db import SessionLocal
from app.main import create_app
from app.modules.mail.models import OutboxMessage

from .conftest import PASSWORD, register, register_verified
from .test_companions import japan


@pytest.fixture
def demo(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    s = get_settings()
    monkeypatch.setattr(s, "demo_mode", True)
    monkeypatch.setattr(s, "smtp_host", None)
    yield


def outbox() -> int:
    with SessionLocal() as db:
        return db.scalar(select(func.count()).select_from(OutboxMessage)) or 0


def test_sign_up_is_confirmed_straight_away_and_nothing_is_queued(
    demo: None, client: TestClient
) -> None:
    res = client.post(
        "/auth/register",
        json={
            "name": "Demo Visitor",
            "email": "visitor@example.com",
            "password": PASSWORD,
            "accept_terms": True,
        },
    )
    assert res.status_code == 201
    assert res.json()["onboarding"] == "travel_profile"
    assert outbox() == 0


def test_an_invite_answers_with_its_link(demo: None, client: TestClient) -> None:
    register(client)  # confirmed already: no code
    trip_id = japan(client)
    res = client.post(
        f"/trips/{trip_id}/invites", json={"email": "ann@example.com", "role": "editor"}
    )
    assert res.status_code == 201
    link = res.json()["invite_link"]
    assert "/invite/" in link
    assert outbox() == 0
    # the link works
    assert client.get(f"/invites/{link.rsplit('/', 1)[1]}").status_code == 200


def test_password_reset_says_it_needs_email(demo: None, client: TestClient) -> None:
    res = client.post("/auth/forgot-password", json={"email": "viktoria@example.com"})
    assert res.status_code == 503
    assert res.json()["type"] == "no_email"


def test_with_an_email_provider_a_demo_sends_email_as_usual(
    monkeypatch: pytest.MonkeyPatch, client: TestClient
) -> None:
    monkeypatch.setattr(get_settings(), "demo_mode", True)
    monkeypatch.setattr(get_settings(), "smtp_host", "smtp.example.com")
    register_verified(client)
    trip_id = japan(client)
    res = client.post(
        f"/trips/{trip_id}/invites", json={"email": "ann@example.com", "role": "editor"}
    )
    assert res.json()["invite_link"] is None


def test_outside_a_demo_invites_never_show_their_link(client: TestClient) -> None:
    register_verified(client)
    trip_id = japan(client)
    res = client.post(
        f"/trips/{trip_id}/invites", json={"email": "ann@example.com", "role": "editor"}
    )
    assert res.json()["invite_link"] is None


def test_production_needs_a_scanner_unless_it_is_a_demo(monkeypatch: pytest.MonkeyPatch) -> None:
    s = get_settings()
    monkeypatch.setattr(s, "env", "prod")
    monkeypatch.setattr(s, "upload_key", "a" * 44)
    monkeypatch.setattr(s, "clamav_host", None)
    with pytest.raises(RuntimeError, match="CLAMAV_HOST"):
        create_app()
    monkeypatch.setattr(s, "demo_mode", True)
    create_app()  # local storage and no scanner are fine for a demo


@pytest.mark.parametrize(
    "url",
    ["postgres://u:p@host/db?sslmode=require", "postgresql://u:p@host/db?sslmode=require"],
)
def test_hosted_postgres_urls_use_psycopg(url: str) -> None:
    assert Settings(database_url=url).database_url == (
        "postgresql+psycopg://u:p@host/db?sslmode=require"
    )
