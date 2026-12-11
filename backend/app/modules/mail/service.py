"""Emails: queued in the outbox with the change that causes them, delivered by the worker.

Queueing in the same transaction means an email goes out only if its change was saved (no
invite for a trip that failed to save), and a slow or failing provider never slows a request.
"""

import logging
import re
import smtplib
import ssl
from datetime import datetime, timedelta
from email.message import EmailMessage
from email.utils import formatdate, make_msgid, parseaddr
from pathlib import Path
from typing import Protocol

from sqlalchemy import and_, delete, func, or_, select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.db import utcnow
from app.modules.mail.letter import LOGO_CID, Letter
from app.modules.mail.models import OutboxMessage

log = logging.getLogger("wayfar.mail")

LOGO = (Path(__file__).parent / "logo.png").read_bytes()
MAX_ATTEMPTS = 8  # with the waits below, about four hours of retries
BATCH = 20
KEEP_DAYS = 30  # who was sent what, without the text, for support questions


def send(db: Session, to: str, subject: str, letter: Letter) -> None:
    """Queue an email. It's delivered after the caller commits. (A demo without an email
    provider has nobody to deliver it: nothing is kept.)"""
    if not get_settings().sends_email:
        return
    body = letter.text()
    db.add(OutboxMessage(to=to, subject=subject, body=body, html=letter.html()))
    if get_settings().env == "dev":
        log.info("mail to=%s subject=%s\n%s", to, subject, body)


def plain(text: str) -> str:
    """Text a traveller wrote (a name, a trip title), safe to quote in an email to someone else:
    on one line, and without anything an email app would turn into a link."""
    text = " ".join(text.split()).replace("://", " ")
    # "evil.example" becomes "evil. example"; numbers like 3.5 stay as they are
    return re.sub(r"(?<=\w)[.\u3002\uff0e\uff61](?=[^\W\d_])", ". ", text)


def first_name(name: str) -> str:
    return plain(name).split(" ")[0]


def count_since(db: Session, to: str, subject: str, since: datetime) -> int:
    """How many emails with this subject were queued to an address since then."""
    stmt = select(func.count()).where(
        OutboxMessage.to == to, OutboxMessage.subject == subject, OutboxMessage.created_at > since
    )
    return db.scalar(stmt) or 0


def recent(db: Session, limit: int = 50) -> list[OutboxMessage]:
    stmt = select(OutboxMessage).order_by(OutboxMessage.created_at.desc()).limit(limit)
    return list(db.scalars(stmt))


# ---------------- delivery (the worker) ----------------


class Transport(Protocol):
    def send(self, message: EmailMessage) -> None: ...


class SMTPTransport:
    """Any SMTP provider: Resend (smtp.resend.com), Brevo, SES, or Mailpit on a dev machine."""

    def __init__(self, s: Settings) -> None:
        assert s.smtp_host
        self.s = s

    def send(self, message: EmailMessage) -> None:
        s = self.s
        assert s.smtp_host
        context = ssl.create_default_context()
        smtp: smtplib.SMTP
        if s.smtp_security == "ssl":
            smtp = smtplib.SMTP_SSL(s.smtp_host, s.smtp_port, timeout=20, context=context)
        else:
            smtp = smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=20)
        with smtp:
            if s.smtp_security == "starttls":
                smtp.starttls(context=context)
            if s.smtp_username and s.smtp_password:
                smtp.login(s.smtp_username, s.smtp_password)
            smtp.send_message(message)


def get_transport() -> Transport | None:
    s = get_settings()
    return SMTPTransport(s) if s.smtp_host else None


def _message(m: OutboxMessage, s: Settings) -> EmailMessage:
    msg = EmailMessage()
    msg["From"] = s.mail_from
    msg["To"] = m.to
    msg["Subject"] = " ".join(m.subject.split())  # a header is one line
    msg["Date"] = formatdate(localtime=False)
    domain = parseaddr(s.mail_from)[1].rpartition("@")[2] or None
    msg["Message-ID"] = make_msgid(domain=domain)
    if s.mail_reply_to:
        msg["Reply-To"] = s.mail_reply_to
    # tells mail servers and autoresponders this is an automatic message
    msg["Auto-Submitted"] = "auto-generated"
    msg.set_content(m.body)
    if m.html:  # mail apps show the last version they can
        msg.add_alternative(m.html, subtype="html")
        designed = msg.get_body(("html",))
        assert isinstance(designed, EmailMessage)
        designed.add_related(
            LOGO, "image", "png", cid=f"<{LOGO_CID}>", disposition="inline", filename="wayfar.png"
        )
    return msg


def _wait(attempts: int) -> timedelta:
    return timedelta(minutes=min(2 ** (attempts - 1), 60))


def deliver_pending(db: Session, transport: Transport) -> int:
    """Send what's waiting (one batch). Returns how many were sent."""
    s = get_settings()
    now = utcnow()
    stmt = (
        select(OutboxMessage)
        .where(
            OutboxMessage.sent_at.is_(None),
            OutboxMessage.attempts < MAX_ATTEMPTS,
            or_(OutboxMessage.next_try_at.is_(None), OutboxMessage.next_try_at <= now),
        )
        .order_by(OutboxMessage.created_at)
        .limit(BATCH)
        # a second worker (e.g. during a redeploy) skips what this one is sending
        .with_for_update(skip_locked=True)
    )
    sent = 0
    for m in db.scalars(stmt):
        try:
            transport.send(_message(m, s))
        except (smtplib.SMTPException, OSError) as failed:
            m.attempts += 1
            m.next_try_at = utcnow() + _wait(m.attempts)
            m.last_error = str(failed)[:300]
            if isinstance(failed, smtplib.SMTPRecipientsRefused):
                m.attempts = MAX_ATTEMPTS  # the address doesn't exist: retrying won't help
            # the id only: the address and the text stay out of the logs
            level = logging.ERROR if m.attempts >= MAX_ATTEMPTS else logging.WARNING
            log.log(
                level, "mail %s not sent (attempt %d): %s", m.id, m.attempts, type(failed).__name__
            )
        else:
            m.sent_at = utcnow()
            m.attempts += 1
            m.body, m.html = "", None  # codes and links aren't kept once delivered
            m.last_error = None
            sent += 1
        db.commit()  # each one, so a crash halfway never sends an email twice
    return sent


def purge(db: Session) -> None:
    """Forget delivered and given-up emails after KEEP_DAYS, and the text of given-up ones
    at once."""
    old = utcnow() - timedelta(days=KEEP_DAYS)
    db.execute(
        delete(OutboxMessage).where(
            or_(
                OutboxMessage.sent_at < old,
                and_(OutboxMessage.attempts >= MAX_ATTEMPTS, OutboxMessage.created_at < old),
            )
        )
    )
    for m in db.scalars(
        select(OutboxMessage).where(
            OutboxMessage.sent_at.is_(None),
            OutboxMessage.attempts >= MAX_ATTEMPTS,
            OutboxMessage.body != "",
        )
    ):
        m.body, m.html = "", None
