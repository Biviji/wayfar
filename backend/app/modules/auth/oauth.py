"""Sign in with Google (OpenID Connect: authorization code with PKCE).

The browser only carries Google to us and back: the backend swaps the one-time code for
Google's signed ID token and checks it (signature, issuer, audience, expiry, nonce) before
trusting who the person is. No Google token ever reaches the browser, and nothing but the
sign-in request goes to Google.
"""

import base64
import hashlib
import logging
import re
import secrets
from dataclasses import dataclass
from datetime import timedelta
from functools import lru_cache
from typing import Protocol
from urllib.parse import urlencode

import httpx
import jwt
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.db import aware, utcnow
from app.core.security import hash_token, new_token
from app.modules.auth.models import OAuthAttempt, User, UserIdentity, UserSession

log = logging.getLogger(__name__)

_UNSAFE_CHARS = re.compile(r"[\x00-\x20\x7f\\]")
_DOTS = re.compile(r"(\.|%2e){1,2}", re.IGNORECASE)

ATTEMPT_MINUTES = 10


@dataclass
class Identity:
    """Who the provider says signed in."""

    subject: str
    email: str | None
    email_verified: bool
    name: str | None


class OAuthError(Exception):
    """A sign-in that can't finish; `code` becomes ?oauth_error= on the login page."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


class Provider(Protocol):
    name: str

    def authorize_url(self, state: str, nonce: str, challenge: str) -> str: ...

    def identity(self, code: str, verifier: str, nonce: str) -> Identity: ...


class Google:
    name = "google"
    AUTHORIZE = "https://accounts.google.com/o/oauth2/v2/auth"
    TOKEN_URL = "https://oauth2.googleapis.com/token"  # noqa: S105 (an address, not a secret)
    KEYS = "https://www.googleapis.com/oauth2/v3/certs"
    ISSUERS = ("https://accounts.google.com", "accounts.google.com")

    def __init__(self, client_id: str, secret: str, redirect_uri: str) -> None:
        self._id = client_id
        self._secret = secret
        self._redirect = redirect_uri
        self._http = httpx.Client(timeout=10)
        self._keys = jwt.PyJWKClient(self.KEYS, cache_keys=True, lifespan=3600)

    def authorize_url(self, state: str, nonce: str, challenge: str) -> str:
        return f"{self.AUTHORIZE}?" + urlencode(
            {
                "client_id": self._id,
                "redirect_uri": self._redirect,
                "response_type": "code",
                "scope": "openid email profile",
                "state": state,
                "nonce": nonce,
                "code_challenge": challenge,
                "code_challenge_method": "S256",
                "prompt": "select_account",
            }
        )

    def identity(self, code: str, verifier: str, nonce: str) -> Identity:
        try:
            res = self._http.post(
                self.TOKEN_URL,
                data={
                    "code": code,
                    "client_id": self._id,
                    "client_secret": self._secret,
                    "redirect_uri": self._redirect,
                    "grant_type": "authorization_code",
                    "code_verifier": verifier,
                },
            )
            res.raise_for_status()
            token = str(res.json()["id_token"])
            key = self._keys.get_signing_key_from_jwt(token)
            claims = jwt.decode(
                token,
                key.key,
                algorithms=["RS256"],
                audience=self._id,
                issuer=self.ISSUERS,
                leeway=60,
                options={"require": ["exp", "iat", "iss", "aud", "sub"]},
            )
        except (httpx.HTTPError, KeyError, ValueError, jwt.PyJWTError) as error:
            # never log the response: it can hold tokens
            log.warning("Google sign-in failed: %s", type(error).__name__)
            raise OAuthError("provider_failed") from None
        if claims.get("nonce") != nonce:
            raise OAuthError("provider_failed")
        return Identity(
            subject=str(claims["sub"]),
            email=str(claims["email"]).lower() if claims.get("email") else None,
            email_verified=claims.get("email_verified") is True,
            name=str(claims["name"])[:100] if claims.get("name") else None,
        )


@lru_cache(maxsize=1)
def _google(client_id: str, secret: str, redirect: str) -> Google:
    return Google(client_id, secret, redirect)


def get_google() -> Provider | None:
    """Google sign-in, or None until GOOGLE_CLIENT_ID/SECRET are set (tests use a fake)."""
    s = get_settings()
    if not (s.google_client_id and s.google_client_secret):
        return None
    return _google(s.google_client_id, s.google_client_secret, s.google_redirect_uri)


def safe_next(path: str | None) -> str | None:
    """Only a plain path on our own site (never another site to send the traveller to).

    Browsers drop tabs and line breaks from a URL, read "\\" as "/" and resolve "." and ".."
    (also written %2e), so anything with those is refused. Keep in step with safeNext in the
    website's features/auth/model/routing.ts."""
    if not path or not path.startswith("/") or len(path) > 300 or _UNSAFE_CHARS.search(path):
        return None
    page = re.split(r"[?#]", path, maxsplit=1)[0]
    if "//" in page or any(_DOTS.fullmatch(part) for part in page.split("/")):
        return None
    return path


def start(db: Session, provider: Provider, next_path: str | None) -> tuple[str, str]:
    """A new attempt: the URL to send the browser to, and the state for its cookie."""
    db.execute(delete(OAuthAttempt).where(OAuthAttempt.expires_at < utcnow()))
    state, nonce, verifier = new_token(), secrets.token_urlsafe(24), secrets.token_urlsafe(48)
    challenge = (
        base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    )
    db.add(
        OAuthAttempt(
            state_hash=hash_token(state),
            provider=provider.name,
            nonce=nonce,
            verifier=verifier,
            next_path=safe_next(next_path),
            expires_at=utcnow() + timedelta(minutes=ATTEMPT_MINUTES),
        )
    )
    db.commit()
    return provider.authorize_url(state, nonce, challenge), state


def finish(
    db: Session, provider: Provider, state: str | None, cookie_state: str | None, code: str | None
) -> tuple[User, str | None]:
    """The person who came back, signed in (created or linked if needed), and where to go."""
    # the state must be the one this browser started with, and still fresh; used once
    if not state or not code or not cookie_state or not secrets.compare_digest(state, cookie_state):
        raise OAuthError("expired")
    attempt = db.scalar(select(OAuthAttempt).where(OAuthAttempt.state_hash == hash_token(state)))
    if attempt is None or attempt.provider != provider.name:
        raise OAuthError("expired")
    db.delete(attempt)
    db.commit()
    if aware(attempt.expires_at) <= utcnow():
        raise OAuthError("expired")
    who = provider.identity(code, attempt.verifier, attempt.nonce)
    return sign_in_as(db, provider.name, who), attempt.next_path


def sign_in_as(db: Session, provider: str, who: Identity) -> User:
    """The Wayfar account for this Google account: already linked, linked now by the same
    verified email, or new."""
    link = db.scalar(
        select(UserIdentity).where(
            UserIdentity.provider == provider, UserIdentity.subject == who.subject
        )
    )
    if link is not None:
        user = db.get(User, link.user_id)
        if user is not None:
            return user
    if not who.email or not who.email_verified:
        raise OAuthError("email_unverified")
    user = db.scalar(select(User).where(User.email == who.email))
    if user is None:
        user = User(
            email=who.email,
            name=(who.name or who.email.split("@")[0]).strip()[:100] or "Traveller",
            password_hash=None,
            email_verified_at=utcnow(),
            terms_accepted_at=utcnow(),  # "By continuing you agree…" under the button
        )
        db.add(user)
        db.flush()
    elif user.email_verified_at is None:
        # someone signed up with this email but never proved it; the Google account owner now
        # has: the account becomes theirs, and whatever password was set (by anyone) stops
        # working, with every device signed out
        user.password_hash = None
        user.email_verified_at = utcnow()
        db.execute(delete(UserSession).where(UserSession.user_id == user.id))
    db.add(UserIdentity(user_id=user.id, provider=provider, subject=who.subject, email=who.email))
    db.commit()
    return user


def providers_of(db: Session, user_id: str) -> list[str]:
    return sorted(
        set(db.scalars(select(UserIdentity.provider).where(UserIdentity.user_id == user_id)))
    )
