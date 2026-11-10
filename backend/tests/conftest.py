import os
import re
from collections.abc import Iterator

# Settings are read at import time, so configure the test environment first.
os.environ.setdefault("DATABASE_URL", "sqlite:///./test.db")
os.environ["ENV"] = "dev"  # mounts /dev/mail so tests can read the codes that were "sent"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import select  # noqa: E402

from app.core.db import SessionLocal, engine  # noqa: E402
from app.main import create_app  # noqa: E402
from app.models import Base  # noqa: E402
from app.modules.mail.models import OutboxMessage  # noqa: E402

PASSWORD = "travel2026"


@pytest.fixture(autouse=True)
def fresh_db() -> Iterator[None]:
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
