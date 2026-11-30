import smtplib
import threading
from datetime import timedelta
from email.message import EmailMessage

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app import worker
from app.core.config import get_settings
from app.core.db import SessionLocal, utcnow
from app.modules.auth.models import EmailCode, UserSession
from app.modules.mail import service as mail
from app.modules.mail.models import OutboxMessage

from .conftest import code_from_mail, register


class Outbox:
    """A transport that keeps what it's given (and can be told to fail)."""

    def __init__(self, fail: Exception | None = None) -> None:
        self.sent: list[EmailMessage] = []
        self.fail = fail

    def send(self, message: EmailMessage) -> None:
        if self.fail:
            raise self.fail
        self.sent.append(message)


def _queue(to: str = "ann@example.com", body: str = "Your code is 123456") -> str:
    with SessionLocal() as db:
        mail.send(db, to, "123456 is your Wayfar code", body)
        db.commit()
        latest = select(OutboxMessage.id).order_by(OutboxMessage.created_at.desc()).limit(1)
        return db.scalars(latest).one()


def _row(mail_id: str) -> OutboxMessage:
    with SessionLocal() as db:
        row = db.get(OutboxMessage, mail_id)
        assert row is not None
        return row


def test_a_queued_email_is_delivered_once_and_its_text_forgotten(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(get_settings(), "mail_from", "Wayfar <hello@wayfar.example>")
    mail_id = _queue()
    outbox = Outbox()
    with SessionLocal() as db:
        assert mail.deliver_pending(db, outbox) == 1
        assert mail.deliver_pending(db, outbox) == 0  # never twice

    [msg] = outbox.sent
    assert msg["To"] == "ann@example.com"
    assert msg["From"] == "Wayfar <hello@wayfar.example>"
    assert msg["Message-ID"].endswith("@wayfar.example>")
    assert msg["Auto-Submitted"] == "auto-generated"
    assert "Your code is 123456" in msg.get_content()
    row = _row(mail_id)
    assert row.sent_at is not None
    assert row.body == ""  # the code isn't kept once it's delivered


def test_a_failing_provider_is_retried_later_then_given_up() -> None:
    mail_id = _queue()
    down = Outbox(fail=smtplib.SMTPServerDisconnected("gone"))
    with SessionLocal() as db:
        assert mail.deliver_pending(db, down) == 0
        # waiting: not tried again straight away
        assert mail.deliver_pending(db, down) == 0
    row = _row(mail_id)
    assert row.attempts == 1 and row.sent_at is None and row.next_try_at is not None
    assert row.last_error == "gone"

    # after the wait it goes out
    with SessionLocal() as db:
        db.get(OutboxMessage, mail_id).next_try_at = utcnow() - timedelta(seconds=1)  # type: ignore[union-attr]
        db.commit()
        assert mail.deliver_pending(db, Outbox()) == 1


def test_an_address_that_doesnt_exist_isnt_retried() -> None:
    mail_id = _queue("nobody@example.com")
    refused = smtplib.SMTPRecipientsRefused({"nobody@example.com": (550, b"no such user")})
    with SessionLocal() as db:
        mail.deliver_pending(db, Outbox(fail=refused))
    assert _row(mail_id).attempts == mail.MAX_ATTEMPTS
    with SessionLocal() as db:
        mail.purge(db)
        db.commit()
    assert _row(mail_id).body == ""  # given up: the text goes at once


def test_housekeeping_forgets_expired_sessions_codes_and_old_emails(client: TestClient) -> None:
    register(client, "ann@example.com")
    code_from_mail("ann@example.com")
    old = utcnow() - timedelta(days=mail.KEEP_DAYS + 1)
    with SessionLocal() as db:
        for s in db.scalars(select(UserSession)):
            s.expires_at = utcnow() - timedelta(minutes=1)
        for c in db.scalars(select(EmailCode)):
            c.expires_at = utcnow() - timedelta(minutes=1)
        for m in db.scalars(select(OutboxMessage)):
            m.sent_at = old
        db.commit()
    keep = _queue()  # still waiting to go out: kept

    worker.housekeeping()

    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(UserSession)) == 0
        assert db.scalar(select(func.count()).select_from(EmailCode)) == 0
        assert db.scalars(select(OutboxMessage.id)).all() == [keep]
    # the expired session no longer logs in
    assert client.get("/auth/me").status_code == 401


def test_the_worker_sends_what_a_request_queued(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    outbox = Outbox()
    monkeypatch.setattr(mail, "get_transport", lambda: outbox)
    monkeypatch.setattr(worker, "POLL_SECONDS", 0.05)
    stop = threading.Event()
    thread = threading.Thread(target=worker.run, args=(stop,))
    thread.start()
    try:
        register(client, "ann@example.com")
        for _ in range(100):
            if outbox.sent:
                break
            stop.wait(0.05)
    finally:
        stop.set()
        thread.join(5)
    assert [m["To"] for m in outbox.sent] == ["ann@example.com"]
    assert "verification code" in outbox.sent[0].get_content()


def test_production_won_t_start_the_worker_without_smtp(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(get_settings(), "env", "prod")
    monkeypatch.setattr(get_settings(), "smtp_host", None)
    with pytest.raises(SystemExit, match="SMTP_HOST"):
        worker.run(threading.Event())


def test_mail_text_stays_out_of_the_logs_outside_development(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    monkeypatch.setattr(get_settings(), "env", "prod")
    with caplog.at_level("DEBUG"):
        _queue(body="Reset your password: https://wayfar.example/reset-password/SECRET")
        with SessionLocal() as db:
            mail.deliver_pending(db, Outbox(fail=OSError("refused ann@example.com")))
    assert "SECRET" not in caplog.text
    assert "ann@example.com" not in caplog.text
