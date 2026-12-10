import time
from collections.abc import Iterator
from types import SimpleNamespace
from urllib.parse import parse_qs, urlparse

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from app.main import create_app
from app.modules.auth import oauth

from .conftest import PASSWORD, register

FRONT = "http://localhost:3100"


class FakeGoogle:
    name = "google"

    def __init__(self) -> None:
        self.who = oauth.Identity("g-123", "mei@example.com", True, "Mei Ling")
        self.nonces: dict[str, str] = {}

    def authorize_url(self, state: str, nonce: str, challenge: str) -> str:
        self.nonces[state] = nonce
        return f"https://google.test/auth?state={state}&challenge={challenge}"

    def identity(self, code: str, verifier: str, nonce: str) -> oauth.Identity:
        if code != "good" or not verifier or nonce not in self.nonces.values():
            raise oauth.OAuthError("provider_failed")
        return self.who


@pytest.fixture
def google() -> FakeGoogle:
    return FakeGoogle()


@pytest.fixture
def client(google: FakeGoogle) -> Iterator[TestClient]:
    app = create_app()
    app.dependency_overrides[oauth.get_google] = lambda: google
    yield TestClient(app, follow_redirects=False)


def sign_in(client: TestClient, next_path: str | None = None, code: str = "good") -> httpx.Response:
    start = client.get("/auth/google/start", params={"next": next_path} if next_path else None)
    assert start.status_code == 303
    state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]
    return client.get("/auth/google/callback", params={"state": state, "code": code})


def test_a_new_traveller_signs_up_with_google(client: TestClient) -> None:
    res = sign_in(client, "/trips/new")
    assert res.status_code == 303
    assert res.headers["location"] == f"{FRONT}/login?next=/trips/new"
    me = client.get("/auth/me").json()
    assert me["email"] == "mei@example.com"
    assert me["name"] == "Mei Ling"
    assert me["email_verified"] is True  # Google has checked it
    assert me["has_password"] is False
    assert me["sign_in_with"] == ["google"]
    assert me["onboarding"] == "travel_profile"
    # next time: the same account
    client.post("/auth/logout")
    sign_in(client)
    assert client.get("/auth/me").json()["id"] == me["id"]


def test_google_links_to_a_verified_account_with_that_email(
    client: TestClient, google: FakeGoogle
) -> None:
    user = register(client, "mei@example.com")
    from .conftest import code_from_mail

    client.post("/auth/verify-email", json={"code": code_from_mail("mei@example.com")})
    client.post("/auth/logout")
    sign_in(client)
    me = client.get("/auth/me").json()
    assert me["id"] == user["id"]
    assert me["has_password"] is True  # the password still works too
    assert me["sign_in_with"] == ["google"]
    client.post("/auth/logout")
    ok = client.post("/auth/login", json={"email": "mei@example.com", "password": PASSWORD})
    assert ok.status_code == 200


def test_an_unproven_account_with_the_email_goes_to_the_google_owner(client: TestClient) -> None:
    # someone signed up with Mei's email but never verified it
    squatter = TestClient(create_app())
    register(squatter, "mei@example.com")
    sign_in(client)
    me = client.get("/auth/me").json()
    assert me["has_password"] is False and me["email_verified"] is True
    # the squatter's password and session no longer work
    assert squatter.get("/auth/me").status_code == 401
    bad = squatter.post("/auth/login", json={"email": "mei@example.com", "password": PASSWORD})
    assert bad.status_code == 401


def test_sign_in_needs_a_verified_email(client: TestClient, google: FakeGoogle) -> None:
    google.who = oauth.Identity("g-9", "x@example.com", False, None)
    res = sign_in(client)
    assert res.headers["location"] == f"{FRONT}/login?oauth_error=email_unverified"
    assert client.get("/auth/me").status_code == 401


def test_the_callback_must_belong_to_this_browser(client: TestClient) -> None:
    start = client.get("/auth/google/start")
    state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]
    # another browser (no cookie) can't finish it
    other = TestClient(client.app, follow_redirects=False)
    res = other.get("/auth/google/callback", params={"state": state, "code": "good"})
    assert res.headers["location"].endswith("oauth_error=expired")
    # nor can a made-up state, or the same one twice
    res = client.get("/auth/google/callback", params={"state": "made-up", "code": "good"})
    assert res.headers["location"].endswith("oauth_error=expired")
    first = client.get("/auth/google/start")
    state = parse_qs(urlparse(first.headers["location"]).query)["state"][0]
    assert (
        client.get("/auth/google/callback", params={"state": state, "code": "good"}).headers[
            "location"
        ]
        == f"{FRONT}/login"
    )
    client.cookies.set("wayfar_oauth", state)
    again = client.get("/auth/google/callback", params={"state": state, "code": "good"})
    assert again.headers["location"].endswith("oauth_error=expired")


def test_cancel_failures_and_unsafe_next(client: TestClient) -> None:
    res = client.get("/auth/google/callback", params={"error": "access_denied"})
    assert res.headers["location"].endswith("oauth_error=cancelled")
    assert sign_in(client, code="bad").headers["location"].endswith("oauth_error=provider_failed")
    # only our own pages: never another site
    for evil in [
        "https://evil.example",
        "//evil.example",
        "/\\evil.example",
        "/\t/evil.example",
        "/\n/evil.example",
        "/.//evil.example",
        "/trips/..//evil.example",
        "/%2e//evil.example",
    ]:
        client.post("/auth/logout")
        assert sign_in(client, evil).headers["location"] == f"{FRONT}/login"


def test_the_next_page_keeps_its_query(client: TestClient) -> None:
    page = "/visa-check?from=DE&to=US"
    location = sign_in(client, page).headers["location"]
    # one `next` parameter holding the whole page, not a `to` that leaks into the log-in URL
    assert parse_qs(urlparse(location).query) == {"next": [page]}


def test_google_off_without_keys() -> None:
    app = create_app()
    app.dependency_overrides[oauth.get_google] = lambda: None
    res = TestClient(app, follow_redirects=False).get("/auth/google/start")
    assert res.headers["location"] == f"{FRONT}/login?oauth_error=unavailable"


def test_a_google_only_account_can_set_a_password_and_be_deleted(client: TestClient) -> None:
    sign_in(client)
    res = client.post("/auth/password", json={"new_password": "newpass2026"})
    assert res.status_code in (200, 204), res.text
    assert client.get("/auth/me").json()["has_password"] is True
    client.post("/auth/logout")
    ok = client.post("/auth/login", json={"email": "mei@example.com", "password": "newpass2026"})
    assert ok.status_code == 200
    # a new Google-only account is deleted without a password
    other = TestClient(client.app, follow_redirects=False)
    client.app.dependency_overrides[oauth.get_google]().who = oauth.Identity(  # type: ignore[attr-defined]
        "g-2", "ana@example.com", True, "Ana"
    )
    sign_in(other)
    assert other.request("DELETE", "/account", json={}).status_code in (200, 204)
    assert other.get("/auth/me").status_code == 401


def test_google_id_tokens_are_checked(monkeypatch: pytest.MonkeyPatch) -> None:
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    now = int(time.time())

    def token(**claims: object) -> str:
        body = {
            "iss": "https://accounts.google.com",
            "aud": "client-1",
            "sub": "g-1",
            "email": "Mei@Example.com",
            "email_verified": True,
            "name": "Mei",
            "nonce": "n-1",
            "iat": now,
            "exp": now + 600,
            **claims,
        }
        return jwt.encode(body, key, algorithm="RS256")

    google = oauth.Google("client-1", "secret", "http://localhost:8000/auth/google/callback")
    google._keys = SimpleNamespace(  # type: ignore[assignment]
        get_signing_key_from_jwt=lambda _t: SimpleNamespace(key=key.public_key())
    )
    sent: list[httpx.Request] = []

    def answer(id_token: str) -> None:
        def handler(request: httpx.Request) -> httpx.Response:
            sent.append(request)
            return httpx.Response(200, json={"id_token": id_token, "access_token": "a"})

        google._http = httpx.Client(transport=httpx.MockTransport(handler))

    answer(token())
    who = google.identity("code-1", "verifier-1", "n-1")
    assert (who.subject, who.email, who.email_verified) == ("g-1", "mei@example.com", True)
    form = parse_qs(sent[0].content.decode())
    assert form["code_verifier"] == ["verifier-1"] and form["client_secret"] == ["secret"]

    for bad in [
        token(aud="someone-else"),
        token(iss="https://evil.example"),
        token(exp=now - 3600),
        token(nonce="n-2"),
    ]:
        answer(bad)
        with pytest.raises(oauth.OAuthError):
            google.identity("code-1", "verifier-1", "n-1")
    # signed by another key
    other = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    answer(
        jwt.encode(
            {
                "iss": "https://accounts.google.com",
                "aud": "client-1",
                "sub": "x",
                "iat": now,
                "exp": now + 600,
                "nonce": "n-1",
            },
            other,
            algorithm="RS256",
        )
    )
    with pytest.raises(oauth.OAuthError):
        google.identity("code-1", "verifier-1", "n-1")
    assert "accounts.google.com" in google.authorize_url("s", "n", "c")
