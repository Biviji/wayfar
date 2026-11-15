"""Who did what with which stored file: an access log for documents and journal photos.

Lines carry ids only (account, trip, file) and the action, never a file's contents, its name
or a link to it.
"""

import json
import logging

log = logging.getLogger("wayfar.audit")
if not log.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(asctime)s AUDIT %(message)s"))
    log.addHandler(handler)
    log.setLevel(logging.INFO)
    log.propagate = False


def audit(action: str, user_id: str, **ids: str | None) -> None:
    """e.g. audit("document.download", user.id, trip=trip_id, document=doc_id)."""
    log.info(json.dumps({"action": action, "user": user_id, **ids}, separators=(",", ":")))
