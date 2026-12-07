import os
import re
from collections.abc import Iterator

# Settings are read at import time, so configure the test environment first.
# The tests drop and recreate every table, so they get a database of their own (TEST_DATABASE_URL,
# by default wayfar_test in the development Postgres), never the one you develop on.
os.environ["DATABASE_URL"] = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+psycopg://wayfar:wayfar@127.0.0.1:5432/wayfar_test"
)
os.environ["ENV"] = "dev"  # mounts /dev/mail so tests can read the codes that were "sent"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import select, text  # noqa: E402

from app.core.db import SessionLocal, engine  # noqa: E402
from app.main import create_app  # noqa: E402
from app.models import Base  # noqa: E402
from app.modules.mail.models import OutboxMessage  # noqa: E402

PASSWORD = "travel2026"


@pytest.fixture(scope="session")
def tables() -> None:
    """The tables, made afresh once per run (so they always match the models)."""
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)


@pytest.fixture(autouse=True)
def fresh_db(tables: None) -> Iterator[None]:
    """Every test starts with empty tables: one TRUNCATE on Postgres (much faster than
    recreating them), a rebuild on SQLite."""
    if engine.dialect.name == "postgresql":
        names = ", ".join(f'"{t.name}"' for t in Base.metadata.sorted_tables)
        with engine.begin() as conn:
            conn.execute(text(f"TRUNCATE {names} RESTART IDENTITY CASCADE"))
    else:
        Base.metadata.drop_all(engine)
        Base.metadata.create_all(engine)
    yield


@pytest.fixture
def client() -> TestClient:
    return TestClient(create_app())


def last_mail(to: str) -> OutboxMessage:
    with SessionLocal() as db:
        msg = db.scalar(
            select(OutboxMessage)
            .where(OutboxMessage.to == to)
            .order_by(OutboxMessage.created_at.desc())
        )
        assert msg is not None, f"no mail to {to}"
        return msg


def code_from_mail(to: str) -> str:
    match = re.search(r"\b(\d{6})\b", last_mail(to).body)
    assert match
    return match.group(1)


def register(client: TestClient, email: str = "viktoria@example.com", **extra: object) -> dict:
    body = {
        "name": "Viktoria Ivanova",
        "email": email,
        "password": PASSWORD,
        "accept_terms": True,
        **extra,
    }
    res = client.post("/auth/register", json=body)
    assert res.status_code == 201, res.text
    return res.json()


def register_verified(client: TestClient, email: str = "viktoria@example.com") -> dict:
    register(client, email)
    res = client.post("/auth/verify-email", json={"code": code_from_mail(email)})
    assert res.status_code == 200, res.text
    return res.json()
