"""Moving a local SQLite database into Postgres (scripts/sqlite_to_postgres.py)."""

from datetime import UTC, datetime
from pathlib import Path

import pytest
from sqlalchemy import create_engine, insert, select

from app.core.db import SessionLocal, engine
from app.models import Base
from app.modules.auth.models import User
from scripts import sqlite_to_postgres

pytestmark = pytest.mark.skipif(engine.dialect.name != "postgresql", reason="needs Postgres")


def an_old_database(path: Path) -> Path:
    old = create_engine(f"sqlite:///{path}")
    Base.metadata.create_all(old)
    with old.begin() as conn:
        conn.execute(
            insert(User.__table__),
            [
                {
                    "id": "u1",
                    "email": "viktoria@example.com",
                    "name": "Viktoria Ivanova",
                    "terms_accepted_at": datetime(2026, 5, 1, 9, 30),  # naive, as SQLite keeps it
                    "marketing_opt_in": False,
                    "failed_logins": 0,
                    "created_at": datetime(2026, 5, 1, 9, 30),
                }
            ],
        )
    old.dispose()
    return path


def test_copies_the_rows_and_keeps_times_in_utc(tmp_path: Path) -> None:
    path = an_old_database(tmp_path / "wayfar.db")
    assert sqlite_to_postgres.main([str(path)]) == 0
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == "viktoria@example.com"))
        assert user is not None
        assert user.created_at == datetime(2026, 5, 1, 9, 30, tzinfo=UTC)


def test_never_copies_over_existing_data_unless_asked(tmp_path: Path) -> None:
    path = an_old_database(tmp_path / "wayfar.db")
    assert sqlite_to_postgres.main([str(path)]) == 0
    assert sqlite_to_postgres.main([str(path)]) == 1  # refused: Postgres has data
    assert sqlite_to_postgres.main([str(path), "--replace"]) == 0
    with SessionLocal() as db:
        assert len(list(db.scalars(select(User)))) == 1
