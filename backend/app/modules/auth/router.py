from typing import Annotated
from urllib.parse import quote

from fastapi import APIRouter, Cookie, Depends, Query, Response, status
from fastapi.responses import RedirectResponse

from app.core.config import get_settings
from app.core.db import DbSession
from app.core.errors import ApiError
from app.core.rate_limit import per_ip
from app.modules.auth import oauth, service
from app.modules.auth.models import User
from app.modules.auth.schemas import (
    AccountUpdateIn,
    ChangePasswordIn,
    ForgotPasswordIn,
    LoginIn,
    RegisterIn,
    ResendOut,
    ResetInfoOut,
    ResetPasswordIn,
    UserOut,
    VerifyEmailIn,
)

router = APIRouter(prefix="/auth", tags=["auth"])

SessionToken = Annotated[str | None, Cookie(alias=get_settings().session_cookie)]


def signed_in_user(db: DbSession, token: SessionToken = None) -> User:
    """Someone logged in, even if they haven't confirmed their email address yet."""
    return service.user_for_token(db, token)


# Only for what a new account needs before it confirms its address: seeing its state, the code,
# and its right to a copy of its data or to leave. Everything else takes CurrentUser.
SignedInUser = Annotated[User, Depends(signed_in_user)]


def current_user(user: SignedInUser) -> User:
    """Dependency for routes that need a logged-in user (other modules use it too). Their email
    address is confirmed: nobody acts under, or sends invites from, an address they don't own."""
    if user.email_verified_at is None:
        raise ApiError(403, "email_not_verified", "Confirm your email address first.")
    return user


CurrentUser = Annotated[User, Depends(current_user)]


def _set_cookie(response: Response, session: service.NewSession) -> None:
    s = get_settings()
    response.set_cookie(
        s.session_cookie,
        session.token,
        # without "keep me logged in" the cookie ends with the browser session
        expires=session.expires_at if session.remember else None,
        httponly=True,
        secure=s.cookies_secure,
        samesite="lax",
        path="/",
    )


@router.post(
    "/register",
    response_model=UserOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(per_ip("register", 10, 3600))],
)
def register(data: RegisterIn, response: Response, db: DbSession) -> UserOut:
    user = service.register(db, data)
    _set_cookie(response, service.start_session(db, user, remember=False))
    db.commit()
    return service.to_out(db, user)


@router.post("/login", response_model=UserOut, dependencies=[Depends(per_ip("login", 20, 900))])
def login(data: LoginIn, response: Response, db: DbSession) -> UserOut:
    user = service.login(db, data.email, data.password)
    _set_cookie(response, service.start_session(db, user, data.remember))
    db.commit()
    return service.to_out(db, user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response, db: DbSession, token: SessionToken = None) -> None:
    service.end_session(db, token)
    response.delete_cookie(get_settings().session_cookie, path="/")


@router.get("/me", response_model=UserOut)
def me(user: SignedInUser, db: DbSession) -> UserOut:
    return service.to_out(db, user)


@router.patch("/me", response_model=UserOut)
def update_me(data: AccountUpdateIn, user: CurrentUser, db: DbSession) -> UserOut:
    return service.to_out(db, service.update_account(db, user, data.marketing_opt_in))


@router.post("/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    data: ChangePasswordIn, user: CurrentUser, db: DbSession, token: SessionToken = None
) -> None:
    service.change_password(db, user, data.current_password, data.new_password, token)


@router.post(
    "/verify-email",
    response_model=UserOut,
    dependencies=[Depends(per_ip("verify", 30, 3600))],
)
def verify_email(data: VerifyEmailIn, user: SignedInUser, db: DbSession) -> UserOut:
    return service.to_out(db, service.verify_email(db, user, data.code))


@router.get("/verify-email/resend", response_model=ResendOut)
def resend_status(user: SignedInUser, db: DbSession) -> ResendOut:
    return ResendOut(retry_after=service.resend_wait(db, user))


@router.post("/verify-email/resend", response_model=ResendOut)
def resend(user: SignedInUser, db: DbSession) -> ResendOut:
    return ResendOut(retry_after=service.resend_verify_code(db, user))


@router.post(
    "/forgot-password",
    response_model=ResendOut,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(per_ip("forgot", 10, 3600))],
)
def forgot_password(data: ForgotPasswordIn, db: DbSession) -> ResendOut:
    if not get_settings().sends_email:
        raise ApiError(503, "no_email", "This demo can't send email, so it can't reset passwords.")
    return ResendOut(retry_after=service.request_password_reset(db, data.email))


@router.get("/reset-password/{token}", response_model=ResetInfoOut)
def reset_info(token: str, db: DbSession) -> ResetInfoOut:
    return ResetInfoOut(email=service.reset_info(db, token))


@router.post(
    "/reset-password",
    response_model=UserOut,
    dependencies=[Depends(per_ip("reset", 20, 3600))],
)
def reset_password(data: ResetPasswordIn, response: Response, db: DbSession) -> UserOut:
    user = service.reset_password(db, data.token, data.password)
    # "You'll stay logged in on this device."
    _set_cookie(response, service.start_session(db, user, remember=False))
    db.commit()
    return service.to_out(db, user)


# ---------------- Sign in with Google ----------------

GoogleDep = Annotated[oauth.Provider | None, Depends(oauth.get_google)]
OAUTH_COOKIE = "wayfar_oauth"


def _to_login(error: str | None = None, next_path: str | None = None) -> RedirectResponse:
    """Back to the app's login page: it moves a signed-in traveller on (or shows the error)."""
    q = f"?oauth_error={error}" if error else (f"?next={quote(next_path)}" if next_path else "")
    response = RedirectResponse(f"{get_settings().frontend_url}/login{q}", status_code=303)
    response.delete_cookie(OAUTH_COOKIE, path="/")
    return response


@router.get("/google/start", include_in_schema=False)
def google_start(
    db: DbSession,
    google: GoogleDep,
    next: Annotated[str | None, Query(max_length=300)] = None,  # noqa: A002
) -> RedirectResponse:
    """Sends the browser to Google to choose an account."""
    if google is None:
        return _to_login("unavailable")
    url, state = oauth.start(db, google, next)
    response = RedirectResponse(url, status_code=303)
    response.set_cookie(
        OAUTH_COOKIE,
        state,
        max_age=oauth.ATTEMPT_MINUTES * 60,
        httponly=True,
        secure=get_settings().cookies_secure,
        samesite="lax",  # sent when Google sends the browser back (a top-level GET)
        path="/",
    )
    return response


@router.get("/google/callback", include_in_schema=False)
def google_callback(
    db: DbSession,
    google: GoogleDep,
    state: Annotated[str | None, Query(max_length=200)] = None,
    code: Annotated[str | None, Query(max_length=2000)] = None,
    error: Annotated[str | None, Query(max_length=200)] = None,
    cookie_state: Annotated[str | None, Cookie(alias=OAUTH_COOKIE)] = None,
) -> RedirectResponse:
    """Google sends the browser back here: sign the traveller in and return to the app."""
    if google is None:
        return _to_login("unavailable")
    if error:  # e.g. they pressed Cancel at Google
        return _to_login("cancelled")
    try:
        user, next_path = oauth.finish(db, google, state, cookie_state, code)
    except oauth.OAuthError as failed:
        return _to_login(failed.code)
    response = _to_login(next_path=next_path)
    _set_cookie(response, service.start_session(db, user, remember=True))
    db.commit()
    return response
