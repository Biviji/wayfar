"""Accounts, sessions, email verification and password reset."""

import math
from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.db import aware, utcnow
from app.core.errors import ApiError, field_error
from app.core.security import (
    hash_password,
    hash_token,
    new_code,
    new_token,
    same,
    verify_password,
)
from app.modules.auth import oauth
from app.modules.auth.models import EmailCode, OAuthAttempt, PasswordReset, User, UserSession
from app.modules.auth.schemas import RegisterIn, UserOut
from app.modules.mail import service as mail
from app.modules.mail.letter import Button, Code, Letter, Note
from app.modules.profile import service as profile


def to_out(db: Session, user: User) -> UserOut:
    if user.email_verified_at is None:
        step = "verify_email"
    elif profile.get(db, user.id) is None:
        step = "travel_profile"
    else:
        step = "done"
    return UserOut(
        id=user.id,
        email=user.email,
        name=user.name,
        email_verified=user.email_verified_at is not None,
        marketing_opt_in=user.marketing_opt_in,
        has_password=user.password_hash is not None,
        sign_in_with=oauth.providers_of(db, user.id),
        onboarding=step,
    )


@dataclass
class NewSession:
    token: str
    expires_at: datetime
    remember: bool


# ---------------- sessions ----------------


def start_session(db: Session, user: User, remember: bool) -> NewSession:
    s = get_settings()
    lifetime = (
        timedelta(days=s.session_days_remember)
        if remember
        else timedelta(hours=s.session_hours_default)
    )
    token = new_token()
    expires = utcnow() + lifetime
    db.add(
        UserSession(
            user_id=user.id, token_hash=hash_token(token), remember=remember, expires_at=expires
        )
    )
    return NewSession(token=token, expires_at=expires, remember=remember)


def user_for_token(db: Session, token: str | None) -> User:
    """The logged-in user, or 401 (`session_expired` → the app shows the session-expired screen)."""
    if not token:
        raise ApiError(401, "not_authenticated", "Log in to continue.")
    session = db.scalar(select(UserSession).where(UserSession.token_hash == hash_token(token)))
    if session is None:
        raise ApiError(401, "session_expired", "Your session has expired. Log in again.")
    if aware(session.expires_at) <= utcnow():
        db.delete(session)
        db.commit()
        raise ApiError(401, "session_expired", "Your session has expired. Log in again.")
    return session.user


def end_session(db: Session, token: str | None) -> None:
    if token:
        db.execute(delete(UserSession).where(UserSession.token_hash == hash_token(token)))
        db.commit()


# ---------------- registration + email verification ----------------


def _send_verify_code(db: Session, user: User) -> None:
    s = get_settings()
    db.execute(delete(EmailCode).where(EmailCode.user_id == user.id, EmailCode.used_at.is_(None)))
    code = new_code()
    db.add(
        EmailCode(
            user_id=user.id,
            code_hash=hash_token(code),
            expires_at=utcnow() + timedelta(minutes=s.verify_code_minutes),
        )
    )
    mail.send(
        db,
        user.email,
        f"{code} is your Wayfar code",
        Letter(
            "Verify your email address",
            [
                f"Hi {mail.first_name(user.name)}, you used this email address to create a Wayfar "
                "account. To confirm that it belongs to you, enter this code on the verification "
                "page:",
                Code(code),
                f"The code expires {s.verify_code_minutes} minutes after this email was sent.",
                Note(
                    "Why you received this email",
                    "Wayfar asks you to confirm your email address when you create an account. "
                    "The account can't be used until you do.",
                ),
                "If you didn't create a Wayfar account, you can ignore this email. Never share "
                "this code with anyone: Wayfar will never ask you for it.",
            ],
            preview=f"The code expires in {s.verify_code_minutes} minutes.",
        ),
    )


def register(db: Session, data: RegisterIn) -> User:
    """A new account, or the one this person already started: signing up again picks up where
    they stopped. Only a confirmed address with another password is refused."""
    # locked, so the address can't be confirmed while the password is being replaced
    user = db.scalar(select(User).where(User.email == data.email).with_for_update())
    if user and user.email_verified_at:
        try:
            # counts wrong passwords like the login form, so this is no way around its lock
            return login(db, data.email, data.password)
        except ApiError as failed:
            if failed.code != "bad_credentials":
                raise
            raise field_error(
                409, "email_taken", "email", "You already have an account with this email."
            ) from None
    if user:
        return _restart_sign_up(db, user, data)
    user = User(
        email=data.email,
        name=data.name,
        password_hash=hash_password(data.password),
        marketing_opt_in=data.marketing,
    )
    db.add(user)
    db.flush()
    if get_settings().sends_email:
        _send_verify_code(db, user)
    else:
        user.email_verified_at = utcnow()  # a demo without email: no code to wait for
    return user


def _restart_sign_up(db: Session, user: User, data: RegisterIn) -> User:
    """Nobody has confirmed this address, so the account belongs to no one yet: the latest
    sign-up replaces the earlier one. With another password everything from before stops working
    (devices and code), so whoever confirms the address is the one who knows the password."""
    wait = resend_wait(db, user)
    if not verify_password(user.password_hash, data.password):
        if wait > 0:
            raise ApiError(
                429,
                "too_soon",
                f"We just sent a code to this address. Try again in {wait} seconds.",
                headers={"Retry-After": str(wait)},
            )
        db.execute(delete(UserSession).where(UserSession.user_id == user.id))
        user.password_hash = hash_password(data.password)
    user.name = data.name
    user.marketing_opt_in = data.marketing
    user.terms_accepted_at = utcnow()
    user.failed_logins = 0
    user.locked_until = None
    if wait == 0:
        _send_verify_code(db, user)
    return user


def _seconds_until(dt: datetime) -> int:
    return max(0, math.ceil((aware(dt) - utcnow()).total_seconds()))


def resend_verify_code(db: Session, user: User) -> int:
    """Send a new code unless one was sent moments ago. Returns seconds until the next resend."""
    s = get_settings()
    if user.email_verified_at:
        raise ApiError(409, "already_verified", "Your email is already verified.")
    last = db.scalar(
        select(EmailCode).where(EmailCode.user_id == user.id).order_by(EmailCode.created_at.desc())
    )
    if last:
        wait = _seconds_until(aware(last.created_at) + timedelta(seconds=s.verify_resend_seconds))
        if wait > 0:
            raise ApiError(
                429,
                "too_soon",
                f"Wait {wait} seconds before asking for another code.",
                headers={"Retry-After": str(wait)},
            )
    _send_verify_code(db, user)
    db.commit()
    return s.verify_resend_seconds


def resend_wait(db: Session, user: User) -> int:
    last = db.scalar(
        select(EmailCode).where(EmailCode.user_id == user.id).order_by(EmailCode.created_at.desc())
    )
    if not last:
        return 0
    return _seconds_until(
        aware(last.created_at) + timedelta(seconds=get_settings().verify_resend_seconds)
    )


def verify_email(db: Session, user: User, code: str) -> User:
    # the same lock as signing up again: a replaced code can't confirm a replaced password
    db.refresh(user, with_for_update=True)
    if user.email_verified_at:
        return user
    s = get_settings()
    record = db.scalar(
        select(EmailCode)
        .where(EmailCode.user_id == user.id, EmailCode.used_at.is_(None))
        .order_by(EmailCode.created_at.desc())
    )
    if (
        record is None
        or aware(record.expires_at) <= utcnow()
        or record.attempts >= s.verify_max_attempts
    ):
        raise field_error(400, "code_expired", "code", "This code has expired. Send a new one.")
    if not same(record.code_hash, hash_token(code)):
        record.attempts += 1
        db.commit()
        left = s.verify_max_attempts - record.attempts
        if left <= 0:
            raise field_error(400, "code_expired", "code", "Too many tries. Send a new code.")
        raise field_error(
            400, "code_wrong", "code", "That code isn't right. Check the email and try again."
        )
    record.used_at = utcnow()
    user.email_verified_at = utcnow()
    db.commit()
    return user


# ---------------- login ----------------

BAD_LOGIN = "Email or password is incorrect."


def login(db: Session, email: str, password: str) -> User:
    s = get_settings()
    user = db.scalar(select(User).where(User.email == email))
    if user and user.locked_until and aware(user.locked_until) > utcnow():
        minutes = max(1, _seconds_until(user.locked_until) // 60)
        raise ApiError(
            429,
            "locked",
            f"Too many failed attempts. Try again in {minutes} minutes or reset your password.",
        )
    ok = verify_password(user.password_hash if user else None, password)
    if not user or not ok:
        if user:
            user.failed_logins += 1
            if user.failed_logins >= s.login_max_failures:
                user.locked_until = utcnow() + timedelta(minutes=s.login_lock_minutes)
                user.failed_logins = 0
            db.commit()
        raise ApiError(401, "bad_credentials", BAD_LOGIN)
    user.failed_logins = 0
    user.locked_until = None
    return user


# ---------------- password reset ----------------


def request_password_reset(db: Session, email: str) -> int:
    """Always looks successful, so the form can't be used to find out who has an account."""
    s = get_settings()
    user = db.scalar(select(User).where(User.email == email))
    if user:
        last = db.scalar(
            select(PasswordReset)
            .where(PasswordReset.user_id == user.id)
            .order_by(PasswordReset.created_at.desc())
        )
        recent = last and _seconds_until(
            aware(last.created_at) + timedelta(seconds=s.reset_resend_seconds)
        )
        if not recent:
            token = new_token()
            db.add(
                PasswordReset(
                    user_id=user.id,
                    token_hash=hash_token(token),
                    expires_at=utcnow() + timedelta(minutes=s.reset_token_minutes),
                )
            )
            link = f"{s.frontend_url}/reset-password?token={token}"
            mail.send(
                db,
                user.email,
                "Reset your Wayfar password",
                Letter(
                    "Reset your password",
                    [
                        f"Hi {mail.first_name(user.name)}, we received a request to reset the "
                        "password of your Wayfar account.",
                        Button("Set a new password", link),
                        f"The link expires in {s.reset_token_minutes} minutes.",
                        Note(
                            "Didn't ask for this?",
                            "You can ignore this email. Your password stays the same.",
                        ),
                    ],
                    preview=f"The link expires in {s.reset_token_minutes} minutes.",
                ),
            )
            db.commit()
    return s.reset_resend_seconds


def _valid_reset(db: Session, token: str) -> PasswordReset:
    record = db.scalar(select(PasswordReset).where(PasswordReset.token_hash == hash_token(token)))
    if record is None or record.used_at or aware(record.expires_at) <= utcnow():
        raise ApiError(
            400,
            "reset_link_invalid",
            "This reset link has expired or was already used. Ask for a new one.",
        )
    return record


def reset_info(db: Session, token: str) -> str:
    record = _valid_reset(db, token)
    user = db.get(User, record.user_id)
    assert user is not None
    return user.email


def reset_password(db: Session, token: str, password: str) -> User:
    record = _valid_reset(db, token)
    user = db.get(User, record.user_id)
    assert user is not None
    record.used_at = utcnow()
    user.password_hash = hash_password(password)
    user.failed_logins = 0
    user.locked_until = None
    # Clicking the link proves the email address too.
    user.email_verified_at = user.email_verified_at or utcnow()
    # Log out every other device.
    db.execute(delete(UserSession).where(UserSession.user_id == user.id))
    _tell_password_changed(db, user)
    return user


# ---------------- account settings ----------------


def _confirm_password(db: Session, user: User, password: str, field: str) -> None:
    """Re-checks the password before a sensitive change. Wrong guesses count towards the same
    lock as logging in, so a stolen or unattended session can't be used to guess it: at the
    limit the account locks and every device is logged out."""
    s = get_settings()
    if user.locked_until and aware(user.locked_until) > utcnow():
        minutes = max(1, _seconds_until(user.locked_until) // 60)
        raise ApiError(
            429,
            "locked",
            f"Too many failed attempts. Try again in {minutes} minutes or reset your password.",
        )
    if verify_password(user.password_hash, password):
        user.failed_logins = 0
        return
    user.failed_logins += 1
    if user.failed_logins >= s.login_max_failures:
        user.locked_until = utcnow() + timedelta(minutes=s.login_lock_minutes)
        user.failed_logins = 0
        db.execute(delete(UserSession).where(UserSession.user_id == user.id))
        db.commit()
        raise ApiError(
            429,
            "locked",
            "Too many wrong passwords, so we logged you out on every device. "
            f"Try again in {s.login_lock_minutes} minutes or reset your password.",
        )
    db.commit()
    raise field_error(400, "wrong_password", field, "This password is incorrect")


def _tell_password_changed(db: Session, user: User) -> None:
    s = get_settings()
    mail.send(
        db,
        user.email,
        "Your Wayfar password was changed",
        Letter(
            "Your password was changed",
            [
                f"Hi {mail.first_name(user.name)}, the password of your Wayfar account was just "
                "changed, and other devices were logged out.",
                "If this was you, there's nothing else to do.",
                Note("Wasn't you?", "Reset your password now to take your account back."),
                Button("Reset password", f"{s.frontend_url}/forgot-password"),
            ],
            preview="If this wasn't you, reset your password now.",
        ),
    )


def change_password(
    db: Session, user: User, current: str, new: str, keep_token: str | None
) -> None:
    """Sets a new password and logs out every other device (this one stays logged in). An
    account that only signs in with Google sets its first one without a current one."""
    if user.password_hash is not None:
        _confirm_password(db, user, current, "current_password")
    if current == new:
        raise field_error(
            400, "same_password", "new_password", "Choose a password you haven't used here"
        )
    user.password_hash = hash_password(new)
    keep = hash_token(keep_token) if keep_token else ""
    db.execute(
        delete(UserSession).where(UserSession.user_id == user.id, UserSession.token_hash != keep)
    )
    _tell_password_changed(db, user)
    db.commit()


def update_account(db: Session, user: User, marketing_opt_in: bool | None) -> User:
    if marketing_opt_in is not None:
        user.marketing_opt_in = marketing_opt_in
    db.commit()
    return user


def confirm_deletion(db: Session, user: User, password: str) -> None:
    """Before an account is deleted (the account module): the password is asked again; an
    account without one (Google only) is confirmed by the dialog alone."""
    if user.password_hash is not None:
        _confirm_password(db, user, password, "password")


def remove(db: Session, user: User) -> None:
    """The account and everything that hangs off it (ON DELETE CASCADE). Not committed."""
    db.delete(user)


def purge_expired(db: Session) -> None:
    """Housekeeping (the worker, hourly): sessions, codes, reset links and Google sign-ins
    that can't be used any more. Not committed."""
    now = utcnow()
    db.execute(delete(UserSession).where(UserSession.expires_at < now))
    db.execute(delete(EmailCode).where(EmailCode.expires_at < now))
    db.execute(delete(PasswordReset).where(PasswordReset.expires_at < now))
    db.execute(delete(OAuthAttempt).where(OAuthAttempt.expires_at < now))


# ---------------- for other modules ----------------


def users_by_id(db: Session, ids: list[str]) -> dict[str, User]:
    """Accounts by id (the people module shows names next to usernames)."""
    if not ids:
        return {}
    return {u.id: u for u in db.scalars(select(User).where(User.id.in_(ids)))}


def ids_by_name(db: Session, text: str, limit: int = 50) -> list[str]:
    """Accounts whose name contains `text` (case-insensitive), for traveller search."""
    return list(
        db.scalars(select(User.id).where(User.name.icontains(text, autoescape=True)).limit(limit))
    )


def rename(db: Session, user: User, name: str) -> User:
    """`name` must already be validated (auth.schemas.FullName)."""
    user.name = name
    db.add(user)
    return user
