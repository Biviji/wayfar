from typing import Any

import pytest
import sentry_sdk
from fastapi.testclient import TestClient
from sentry_sdk.envelope import Envelope
from sentry_sdk.transport import Transport

from app.core.config import get_settings
from app.core.monitoring import init_monitoring, scrub, scrub_text, scrub_url
from app.main import create_app

# what a request sends that must not reach the report (kept up here, away from the code the
# report quotes around the crash)
EMAIL, PASSPORT, SESSION, TOKEN = "ann@example.com", "P1234567", "s3ss", "secret-token"
QUERY = "token=abc"


def test_health_and_ready(client: TestClient) -> None:
    assert client.get("/health").json() == {"status": "ok"}
    res = client.get("/health/ready")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


def test_ready_says_so_when_the_database_is_down(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    from sqlalchemy.orm import Session

    def down(*_: Any, **__: Any) -> None:
        raise ConnectionError("no database")

    monkeypatch.setattr(Session, "execute", down)
    res = client.get("/health/ready")
    assert res.status_code == 503
    assert res.json()["type"] == "not_ready"


def test_urls_lose_their_tokens() -> None:
    assert (
        scrub_url("https://w.app/invites/abc123/accept") == "https://w.app/invites/[token]/accept"
    )
    assert scrub_url("/invite/abc?x=1") == "/invite/[token]?x=1"
    assert (
        scrub_url("/reset-password?token=s3cret&next=/trips")
        == "/reset-password?token=[filtered]&next=/trips"
    )
    assert scrub_url("/register?email=ann%40x.com") == "/register?email=[filtered]"
    assert scrub_url("/trips/t1/plan") == "/trips/t1/plan"


def test_messages_lose_addresses_and_query_values() -> None:
    msg = (
        "(psycopg.errors.UniqueViolation) duplicate key\n"
        "[SQL: INSERT INTO users (email, name) VALUES (%(email)s, %(name)s)]\n"
        "[parameters: {'email': 'ann@example.com', 'name': ['Ann', 'B']}]\n"
        "(Background on this error at: https://sqlalche.me/e/20/gkpj)"
    )
    out = scrub_text(msg)
    assert "ann@example.com" not in out and "Ann" not in out
    assert "[parameters: filtered]" in out
    assert "[SQL: INSERT INTO users" in out
    assert "(Background on this error" in out
    assert scrub_text("no account for bo.k+1@mail.co.uk") == "no account for [email]"


def test_event_keeps_only_what_is_safe() -> None:
    event: dict[str, Any] = {
        "request": {
            "url": "https://w.app/invites/tok/accept",
            "query_string": "token=abc&page=2",
            "data": {"password": "x"},
            "cookies": {"wayfar_session": "s"},
            "env": {"REMOTE_ADDR": "1.2.3.4"},
            "headers": {
                "Cookie": "wayfar_session=s",
                "Authorization": "Bearer x",
                "X-Forwarded-For": "1.2.3.4",
                "User-Agent": "Firefox",
                "Referer": "https://w.app/invite/tok",
            },
        },
        "user": {"ip_address": "1.2.3.4"},
        "breadcrumbs": {"values": [{"message": "mail to ann@example.com"}]},
        "extra": {"anything": 1},
        "exception": {"values": [{"type": "ValueError", "value": "bad ann@example.com"}]},
        "logentry": {"message": "for %s", "params": ["ann@example.com"]},
    }
    out = scrub(event)
    req = out["request"]
    assert set(req) == {"url", "query_string", "headers"}
    assert req["url"] == "https://w.app/invites/[token]/accept"
    assert req["query_string"] == "token=[filtered]&page=2"
    assert req["headers"] == {"User-Agent": "Firefox", "Referer": "https://w.app/invite/[token]"}
    assert {"user", "breadcrumbs", "extra"}.isdisjoint(out)
    assert out["exception"]["values"][0]["value"] == "bad [email]"
    assert out["logentry"] == {"message": "for %s"}


class Capture(Transport):
    def __init__(self, options: Any = None) -> None:
        super().__init__(options)
        self.events: list[dict[str, Any]] = []

    def capture_envelope(self, envelope: Envelope) -> None:
        for item in envelope.items:
            if item.type == "event" and item.payload.json:
                self.events.append(item.payload.json)


def test_a_crash_is_reported_without_personal_data(monkeypatch: pytest.MonkeyPatch) -> None:
    assert init_monitoring(get_settings()) is False  # no DSN, nothing starts

    transport = Capture()
    monkeypatch.setenv("SENTRY_DSN", "https://key@sentry.invalid/1")
    get_settings.cache_clear()
    try:
        app = create_app()  # (it starts reporting to the DSN; the line below redirects it)
        assert init_monitoring(get_settings(), transport=transport)

        @app.post("/invites/{token}/boom")
        def boom(token: str, body: dict[str, str]) -> None:
            passport = body["passport"]  # a local variable that must not be sent
            raise RuntimeError(f"failed for {body['email']} ({len(passport)})")

        client = TestClient(app, raise_server_exceptions=False)
        res = client.post(
            f"/invites/{TOKEN}/boom?{QUERY}",
            json={"email": EMAIL, "passport": PASSPORT},
            headers={"Cookie": f"wayfar_session={SESSION}", "Origin": "http://testserver"},
        )
        assert res.status_code == 500
        sentry_sdk.flush()
    finally:
        sentry_sdk.get_client().close()
        sentry_sdk.init()  # back to a client that sends nothing
        get_settings.cache_clear()

    assert len(transport.events) == 1
    sent = str(transport.events[0])
    assert "RuntimeError" in sent and "failed for [email]" in sent
    for secret in (EMAIL, PASSPORT, SESSION, TOKEN, QUERY):
        assert secret not in sent
    frames = transport.events[0]["exception"]["values"][-1]["stacktrace"]["frames"]
    assert all("vars" not in f for f in frames)
