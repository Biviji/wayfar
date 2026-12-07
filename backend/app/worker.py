"""Background work, one process beside the API (the `worker` service in deploy/compose.yaml):

- delivers queued emails within seconds (app/modules/mail/service.py), with retries;
- every hour, forgets what can't be used any more: expired sessions, codes and reset links,
  delivered emails after 30 days, and the documents of trips that are over (after an email
  two days before the end, see app/modules/documents/service.py).

    python -m app.worker
"""

import logging
import signal
import threading
import time
from types import FrameType

from app.core.config import get_settings
from app.core.db import SessionLocal
from app.core.monitoring import init_monitoring
from app.core.storage import get_storage
from app.modules.auth import service as auth
from app.modules.documents import service as documents
from app.modules.mail import service as mail

log = logging.getLogger("wayfar.worker")

POLL_SECONDS = 2
HOUSEKEEPING_SECONDS = 3600


def housekeeping() -> None:
    with SessionLocal() as db:
        auth.purge_expired(db)
        mail.purge(db)
        db.commit()
        reminded = documents.remind_before_deletion(db)
        deleted = documents.purge_finished(db, get_storage())
        if reminded or deleted:
            log.info("trip documents: %d reminders sent, %d deleted", reminded, deleted)


def run(stop: threading.Event) -> None:
    s = get_settings()
    transport = mail.get_transport()
    if transport is None:
        if s.env == "prod":
            raise SystemExit("Production sends email: set SMTP_HOST (see deploy/.env.example)")
        log.warning("no SMTP_HOST: emails stay in the outbox (read them at /dev/mail)")
    last_housekeeping = 0.0
    while not stop.is_set():
        try:
            if transport is not None:
                with SessionLocal() as db:
                    while mail.deliver_pending(db, transport) == mail.BATCH:
                        pass  # a full batch: there may be more waiting
            if time.monotonic() - last_housekeeping >= HOUSEKEEPING_SECONDS:
                housekeeping()
                last_housekeeping = time.monotonic()
        except Exception:
            # e.g. the database restarting: log it (and report it), then carry on
            log.exception("worker round failed")
        stop.wait(POLL_SECONDS)


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    init_monitoring(get_settings())
    stop = threading.Event()

    def _stop(_sig: int, _frame: FrameType | None) -> None:
        stop.set()

    signal.signal(signal.SIGTERM, _stop)
    signal.signal(signal.SIGINT, _stop)
    log.info("worker started")
    run(stop)
    log.info("worker stopped")


if __name__ == "__main__":
    main()
