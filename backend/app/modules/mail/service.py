import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.mail.models import OutboxMessage

log = logging.getLogger("wayfar.mail")


def send(db: Session, to: str, subject: str, body: str) -> None:
    """Queue an email. Until an SMTP provider is configured, messages stay in the outbox."""
    db.add(OutboxMessage(to=to, subject=subject, body=body))
    log.info("mail to=%s subject=%s\n%s", to, subject, body)


def recent(db: Session, limit: int = 50) -> list[OutboxMessage]:
    stmt = select(OutboxMessage).order_by(OutboxMessage.created_at.desc()).limit(limit)
    return list(db.scalars(stmt))
