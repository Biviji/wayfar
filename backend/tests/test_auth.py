import re
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import update

from app.core.config import get_settings
from app.core.db import SessionLocal, utcnow
from app.modules.auth.models import EmailCode, UserSession

from .conftest import PASSWORD, code_from_mail, last_mail, register, register_verified

VALID = {
    "name": "Viktoria Ivanova",
    "email": "viktoria@example.com",
    "password": PASSWORD,
    "accept_terms": True,
}

# ---------------- registration validation ----------------


@pytest.mark.parametrize(
    ("field", "value", "message"),
    [
        ("name", "", "Enter your full name"),
        ("name", " V ", "Enter your full name"),
        ("name", "1234", "Enter your name using letters"),
        ("name", "x" * 101, "Use 100 characters or fewer"),
        ("name", "<script>alert(1)</script>", "Use only letters, spaces, hyphens and apostrophes"),
        ("name", "Viktoria 2", "Use only letters, spaces, hyphens and apostrophes"),
        ("email", "", "Enter a full email address, like name@example.com"),
        ("email", "viktoria@", "Enter a full email address, like name@example.com"),
        ("email", "viktoria@example", "Enter a full email address, like name@example.com"),
        ("email", "vik toria@example.com", "Enter a full email address, like name@example.com"),
        ("password", "short1", "Use at least 8 characters, including a number"),
        ("password", "longbutnonumber", "Use at least 8 characters, including a number"),
        ("password", "1" * 129, "Use 128 characters or fewer"),
        ("accept_terms", False, "Please agree to the Terms of use to continue"),
    ],
)
def test_register_rejects_invalid_field(
    client: TestClient, field: str, value: object, message: str
) -> None:
    res = client.post("/auth/register", json={**VALID, field: value})
    assert res.status_code == 422
    body = res.json()
    assert body["errors"] == {field: message}
    assert body["detail"] == "Fix 1 thing below to continue."


def test_register_reports_every_invalid_field_at_once(client: TestClient) -> None:
    res = client.post(
        "/auth/register",
        json={"name": "Viktoria", "email": "viktoria@", "password": "weak", "accept_terms": False},
    )
    assert res.status_code == 422
    assert set(res.json()["errors"]) == {"email", "password", "accept_terms"}
    assert res.json()["detail"] == "Fix 3 things below to continue."


def test_register_requires_all_fields(client: TestClient) -> None:
    res = client.post("/auth/register", json={})
    assert res.status_code == 422
    assert set(res.json()["errors"]) == {"name", "email", "password", "accept_terms"}


def test_register_creates_account_logs_in_and_emails_a_code(client: TestClient) -> None:
    user = register(client, email="  Viktoria@Example.COM ")
    assert user["email"] == "viktoria@example.com"
    assert user["email_verified"] is False
    assert client.get("/auth/me").json()["id"] == user["id"]
    mail = last_mail("viktoria@example.com")
    assert re.search(r"\b\d{6}\b", mail.subject)
    # the password itself is never stored or sent
    assert PASSWORD not in mail.body


# ---------------- signing up again with the same email ----------------

OTHER = "mountains2027"


def _code_sent_earlier() -> None:
    """As if the last code was sent a few minutes ago: a new one may be sent."""
    with SessionLocal() as db:
        db.execute(update(EmailCode).values(created_at=utcnow() - timedelta(minutes=5)))
        db.commit()


def test_confirmed_email_with_another_password_is_refused(client: TestClient) -> None:
    register_verified(client)
    stranger = TestClient(client.app)
    body = {**VALID, "email": "VIKTORIA@example.com", "name": "Someone Else", "password": OTHER}
    res = stranger.post("/auth/register", json=body)
    assert res.status_code == 409
    assert res.json()["errors"] == {"email": "You already have an account with this email."}
    assert stranger.get("/auth/me").status_code == 401
    # nothing changed for the owner
    assert client.get("/auth/me").json()["name"] == "Viktoria Ivanova"
    res = stranger.post("/auth/login", json={"email": VALID["email"], "password": PASSWORD})
    assert res.status_code == 200


def test_confirmed_email_with_the_right_password_continues(client: TestClient) -> None:
    user = register_verified(client)
    client.post("/auth/logout")
    again = register(client, name="Vika Ivanova")
    assert (again["id"], again["onboarding"]) == (user["id"], "travel_profile")
    assert again["name"] == "Viktoria Ivanova"
    assert client.get("/auth/me").status_code == 200


def test_signing_up_is_no_way_around_the_login_lock(client: TestClient) -> None:
    register_verified(client)
    for _ in range(get_settings().login_max_failures):
        res = client.post("/auth/register", json={**VALID, "password": OTHER})
        assert res.status_code == 409
    res = client.post("/auth/register", json=VALID)
    assert res.status_code == 429
    assert res.json()["type"] == "locked"


def test_unconfirmed_sign_up_continues_with_the_code_already_sent(client: TestClient) -> None:
    user = register(client)
    code = code_from_mail("viktoria@example.com")
    client.post("/auth/logout")
    assert register(client)["id"] == user["id"]
    assert code_from_mail("viktoria@example.com") == code
    assert client.post("/auth/verify-email", json={"code": code}).status_code == 200


def test_unconfirmed_sign_up_gets_a_new_code_later(client: TestClient) -> None:
    register(client)
    first = last_mail("viktoria@example.com").id
    _code_sent_earlier()
    register(client)
    assert last_mail("viktoria@example.com").id != first
    code = code_from_mail("viktoria@example.com")
    assert client.post("/auth/verify-email", json={"code": code}).status_code == 200


def test_unconfirmed_sign_up_is_replaced_by_one_with_another_password(client: TestClient) -> None:
    register(client, name="Someone Else")
    old_code = code_from_mail("viktoria@example.com")
    owner = TestClient(client.app)

    # not twice within a minute: no flood of codes
    res = owner.post("/auth/register", json={**VALID, "password": OTHER})
    assert (res.status_code, res.json()["type"]) == (429, "too_soon")
    assert client.get("/auth/me").status_code == 200

    _code_sent_earlier()
    assert register(owner, password=OTHER)["name"] == "Viktoria Ivanova"
    # the earlier sign-up is over: its device, its password and its code
    assert client.get("/auth/me").status_code == 401
    res = client.post("/auth/login", json={"email": VALID["email"], "password": PASSWORD})
    assert res.status_code == 401
    code = code_from_mail("viktoria@example.com")
    if old_code != code:
        assert owner.post("/auth/verify-email", json={"code": old_code}).status_code == 400
    assert owner.post("/auth/verify-email", json={"code": code}).status_code == 200


# ---------------- email verification ----------------


def test_verify_email_with_correct_code(client: TestClient) -> None:
    register(client)
    res = client.post("/auth/verify-email", json={"code": code_from_mail("viktoria@example.com")})
    assert res.status_code == 200
    assert res.json()["email_verified"] is True


@pytest.mark.parametrize("code", ["", "12345", "1234567", "abcdef"])
def test_verify_email_rejects_malformed_code(client: TestClient, code: str) -> None:
    register(client)
    res = client.post("/auth/verify-email", json={"code": code})
    assert res.status_code == 422
    assert res.json()["errors"] == {"code": "Enter the 6-digit code from the email"}


def test_verify_email_wrong_code_then_lockout(client: TestClient) -> None:
    register(client)
    real = code_from_mail("viktoria@example.com")
    wrong = "000000" if real != "000000" else "111111"
    for _ in range(4):
        res = client.post("/auth/verify-email", json={"code": wrong})
        assert res.status_code == 400
        assert res.json()["errors"]["code"].startswith("That code isn't right")
    res = client.post("/auth/verify-email", json={"code": wrong})
    assert res.json()["errors"]["code"] == "Too many tries. Send a new code."
    # even the right code no longer works
    res = client.post("/auth/verify-email", json={"code": real})
    assert res.status_code == 400


def test_verify_email_expired_code(client: TestClient) -> None:
    register(client)
    with SessionLocal() as db:
        db.execute(update(EmailCode).values(expires_at=utcnow() - timedelta(seconds=1)))
        db.commit()
    res = client.post("/auth/verify-email", json={"code": code_from_mail("viktoria@example.com")})
    assert res.json()["errors"]["code"] == "This code has expired. Send a new one."


def test_resend_is_throttled_then_sends_a_new_code(client: TestClient) -> None:
    register(client)
    first = code_from_mail("viktoria@example.com")
    res = client.post("/auth/verify-email/resend")
    assert res.status_code == 429
    assert int(res.headers["Retry-After"]) > 0
    with SessionLocal() as db:
        db.execute(update(EmailCode).values(created_at=utcnow() - timedelta(minutes=1)))
        db.commit()
    res = client.post("/auth/verify-email/resend")
    assert res.status_code == 200
    assert res.json()["retry_after"] == 30
    second = code_from_mail("viktoria@example.com")
    # the old code stops working once a new one is sent
    if first != second:
        assert client.post("/auth/verify-email", json={"code": first}).status_code == 400
    assert client.post("/auth/verify-email", json={"code": second}).status_code == 200


def test_verification_needs_login(client: TestClient) -> None:
    res = client.post("/auth/verify-email", json={"code": "123456"})
    assert res.status_code == 401


# ---------------- login / logout / sessions ----------------


def test_login_and_logout(client: TestClient) -> None:
    register(client)
    client.post("/auth/logout")
    assert client.get("/auth/me").status_code == 401

    res = client.post("/auth/login", json={"email": "Viktoria@example.com", "password": PASSWORD})
    assert res.status_code == 200
    assert client.get("/auth/me").status_code == 200


@pytest.mark.parametrize(
    ("body", "errors"),
    [
        (
            {"email": "viktoria@", "password": "x"},
            {"email": "Enter a full email address, like name@example.com"},
        ),
        ({"email": "viktoria@example.com", "password": ""}, {"password": "Enter your password"}),
    ],
)
def test_login_validates_fields(client: TestClient, body: dict, errors: dict) -> None:
    res = client.post("/auth/login", json=body)
    assert res.status_code == 422
    assert res.json()["errors"] == errors


def test_login_wrong_password_and_unknown_email_look_the_same(client: TestClient) -> None:
    register(client)
    wrong = client.post(
        "/auth/login", json={"email": "viktoria@example.com", "password": "nope12345"}
    )
    unknown = client.post(
        "/auth/login", json={"email": "nobody@example.com", "password": "nope12345"}
    )
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json()["detail"] == unknown.json()["detail"] == "Email or password is incorrect."


def test_login_locks_after_repeated_failures(client: TestClient) -> None:
    register(client)
    for _ in range(10):
        client.post("/auth/login", json={"email": "viktoria@example.com", "password": "nope12345"})
    res = client.post("/auth/login", json={"email": "viktoria@example.com", "password": PASSWORD})
    assert res.status_code == 429
    assert "Too many failed attempts" in res.json()["detail"]


def test_session_cookie_is_http_only(client: TestClient) -> None:
    res = client.post("/auth/register", json=VALID)
    cookie = res.headers["set-cookie"].lower()
    assert "httponly" in cookie
    assert "samesite=lax" in cookie


def test_session_cookie_is_secure_in_production(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Production sends the session cookie over HTTPS only, even without SECURE_COOKIES."""
    register(client)
    assert (
        "secure"
        not in client.post(
            "/auth/login", json={"email": "viktoria@example.com", "password": PASSWORD}
        )
        .headers["set-cookie"]
        .lower()
    )
    settings = get_settings()
    monkeypatch.setattr(settings, "secure_cookies", False)
    monkeypatch.setattr(settings, "env", "prod")
    res = client.post("/auth/login", json={"email": "viktoria@example.com", "password": PASSWORD})
    assert res.status_code == 200, res.text
    assert "secure" in res.headers["set-cookie"].lower()


def test_remember_me_sets_persistent_cookie(client: TestClient) -> None:
    register(client)
    short = client.post("/auth/login", json={"email": "viktoria@example.com", "password": PASSWORD})
    assert "expires" not in short.headers["set-cookie"].lower()
    long = client.post(
        "/auth/login",
        json={"email": "viktoria@example.com", "password": PASSWORD, "remember": True},
    )
    assert "expires" in long.headers["set-cookie"].lower()


def test_expired_session_is_reported(client: TestClient) -> None:
    register(client)
    with SessionLocal() as db:
        db.execute(update(UserSession).values(expires_at=utcnow() - timedelta(seconds=1)))
        db.commit()
    res = client.get("/auth/me")
    assert res.status_code == 401
    assert res.json()["type"] == "session_expired"


def test_not_logged_in_is_reported(client: TestClient) -> None:
    res = client.get("/auth/me")
    assert res.status_code == 401
    assert res.json()["type"] == "not_authenticated"


# ---------------- password reset ----------------


def _reset_token(email: str) -> str:
    match = re.search(r"token=([\w-]+)", last_mail(email).body)
    assert match
    return match.group(1)


def test_forgot_password_does_not_reveal_accounts(client: TestClient) -> None:
    res = client.post("/auth/forgot-password", json={"email": "nobody@example.com"})
    assert res.status_code == 202


def test_forgot_password_validates_email(client: TestClient) -> None:
    res = client.post("/auth/forgot-password", json={"email": "nobody"})
    assert res.status_code == 422
    assert res.json()["errors"] == {"email": "Enter a full email address, like name@example.com"}


def test_reset_password_flow(client: TestClient) -> None:
    register(client)
    other_device = TestClient(client.app)
    other_device.post("/auth/login", json={"email": "viktoria@example.com", "password": PASSWORD})
    client.post("/auth/logout")

    assert (
        client.post("/auth/forgot-password", json={"email": "viktoria@example.com"}).status_code
        == 202
    )
    token = _reset_token("viktoria@example.com")
    assert client.get(f"/auth/reset-password/{token}").json() == {"email": "viktoria@example.com"}

    weak = client.post("/auth/reset-password", json={"token": token, "password": "weak"})
    assert weak.status_code == 422
    assert weak.json()["errors"] == {"password": "Use at least 8 characters, including a number"}

    res = client.post("/auth/reset-password", json={"token": token, "password": "newpass2027"})
    assert res.status_code == 200
    # logged in here, logged out everywhere else
    assert client.get("/auth/me").status_code == 200
    assert other_device.get("/auth/me").status_code == 401
    assert last_mail("viktoria@example.com").subject == "Your Wayfar password was changed"
    # the link works once
    again = client.post("/auth/reset-password", json={"token": token, "password": "another2028"})
    assert again.status_code == 400
    # old password no longer works, new one does
    client.post("/auth/logout")
    assert (
        client.post(
            "/auth/login", json={"email": "viktoria@example.com", "password": PASSWORD}
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/auth/login", json={"email": "viktoria@example.com", "password": "newpass2027"}
        ).status_code
        == 200
    )


def test_reset_with_unknown_token(client: TestClient) -> None:
    res = client.get("/auth/reset-password/not-a-real-token-123")
    assert res.status_code == 400
    assert res.json()["type"] == "reset_link_invalid"


def test_registration_then_verified_profile_access(client: TestClient) -> None:
    user = register_verified(client)
    assert user["email_verified"] is True


@pytest.mark.parametrize(
    "name", ["Anne-Marie O'Neil", "José Álvarez", "Мария Иванова", "अर्जुन मेहता", "J. R. Smith"]
)
def test_real_names_in_any_alphabet_are_accepted(client: TestClient, name: str) -> None:
    res = client.post("/auth/register", json={**VALID, "name": name})
    assert res.status_code == 201, res.text


def test_huge_requests_are_refused_before_reading(client: TestClient) -> None:
    res = client.post(
        "/auth/login",
        content=b"{" + b" " * 1_100_000 + b"}",
        headers={"content-type": "application/json"},
    )
    assert res.status_code == 413
    assert res.json()["type"] == "too_large"
