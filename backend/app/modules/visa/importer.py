"""Loads data/wayfar-visa.sqlite into the app database.

    uv run python -m app.modules.visa.importer

Run it after `alembic upgrade head` and whenever the visa data is rebuilt. It replaces all rules.
"""

import json
import sqlite3
from collections.abc import Iterable
from datetime import date
from pathlib import Path
from typing import Any

from sqlalchemy import delete, insert
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.modules.visa.models import DestinationPolicy, VisaRule


def _date(v: str | None) -> date | None:
    return date.fromisoformat(v) if v else None


def _json(v: str | None, default: Any) -> Any:
    return json.loads(v) if v else default


def import_visa_data(
    db: Session, source: Path | None = None, passports: Iterable[str] | None = None
) -> int:
    """Replace visa rules with the contents of the SQLite file. Returns the number of rules.

    `passports` limits the import (used by tests to keep them fast).
    """
    path = source or get_settings().visa_sqlite_file
    only = set(passports) if passports else None
    con = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    con.row_factory = sqlite3.Row
    try:
        rules = [
            {
                "passport": r["passport"],
                "destination": r["destination"],
                "status": r["status"],
                "max_stay_days": r["max_stay_days"],
                "stay_rule": r["stay_rule"],
                "conditions": _json(r["conditions"], []),
                "exceptions": _json(r["exceptions"], []),
                "authorization": _json(r["authorization"], None),
                "forms": _json(r["forms"], []),
                "notes": r["notes"],
                "verified": bool(r["verified"]),
                "source_name": r["source_name"],
                "source_url": r["source_url"],
                "last_checked": _date(r["last_checked"]),
                "next_check_due": _date(r["next_check_due"]),
            }
            for r in con.execute("SELECT * FROM visa_rules")
            if only is None or r["passport"] in only
        ]
        policies = [
            {
                "destination": r["destination"],
                "source_name": r["source_name"],
                "source_url": r["source_url"],
                "last_checked": _date(r["last_checked"]),
                "next_check_due": _date(r["next_check_due"]),
                "summary": r["summary"],
            }
            for r in con.execute("SELECT * FROM destination_policies")
        ]
    finally:
        con.close()

    db.execute(delete(VisaRule))
    db.execute(delete(DestinationPolicy))
    for start in range(0, len(rules), 5000):
        db.execute(insert(VisaRule), rules[start : start + 5000])
    if policies:
        db.execute(insert(DestinationPolicy), policies)
    db.commit()
    return len(rules)


if __name__ == "__main__":
    from app.core.db import SessionLocal

    with SessionLocal() as session:
        count = import_visa_data(session)
    print(f"imported {count} visa rules")
