from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, Response, status

from app.core.config import get_settings
from app.core.db import DbSession
from app.modules.auth import service
from app.modules.auth.models import User
from app.modules.auth.schemas import (
    AccountUpdateIn,
    ChangePasswordIn,
    DeleteAccountIn,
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


def current_user(db: DbSession, token: SessionToken = None) -> User:
    """Dependency for routes that need a logged-in user (other modules use it too)."""
    return service.user_for_token(db, token)


CurrentUser = Annotated[User, Depends(current_user)]


def _set_cookie(response: Response, session: service.NewSession) -> None:
    s = get_settings()
    response.set_cookie(
        s.session_cookie,
        session.token,
        # without "keep me logged in" the cookie ends with the browser session
        expires=session.expires_at if session.remember else None,
        httponly=True,
        secure=s.secure_cookies,
        samesite="lax",
        path="/",
    )


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(data: RegisterIn, response: Response, db: DbSession) -> UserOut:
    user = service.register(db, data)
    _set_cookie(response, service.start_session(db, user, remember=False))
    db.commit()
    return service.to_out(db, user)


@router.post("/login", response_model=UserOut)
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
def me(user: CurrentUser, db: DbSession) -> UserOut:
    return service.to_out(db, user)


@router.patch("/me", response_model=UserOut)
def update_me(data: AccountUpdateIn, user: CurrentUser, db: DbSession) -> UserOut:
    return service.to_out(db, service.update_account(db, user, data.marketing_opt_in))


@router.post("/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    data: ChangePasswordIn, user: CurrentUser, db: DbSession, token: SessionToken = None
) -> None:
    service.change_password(db, user, data.current_password, data.new_password, token)


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_me(data: DeleteAccountIn, response: Response, user: CurrentUser, db: DbSession) -> None:
    service.delete_account(db, user, data.password)
    response.delete_cookie(get_settings().session_cookie, path="/")


@router.post("/verify-email", response_model=UserOut)
def verify_email(data: VerifyEmailIn, user: CurrentUser, db: DbSession) -> UserOut:
    return service.to_out(db, service.verify_email(db, user, data.code))


@router.get("/verify-email/resend", response_model=ResendOut)
def resend_status(user: CurrentUser, db: DbSession) -> ResendOut:
    return ResendOut(retry_after=service.resend_wait(db, user))


@router.post("/verify-email/resend", response_model=ResendOut)
def resend(user: CurrentUser, db: DbSession) -> ResendOut:
    return ResendOut(retry_after=service.resend_verify_code(db, user))


@router.post("/forgot-password", response_model=ResendOut, status_code=status.HTTP_202_ACCEPTED)
def forgot_password(data: ForgotPasswordIn, db: DbSession) -> ResendOut:
    return ResendOut(retry_after=service.request_password_reset(db, data.email))


@router.get("/reset-password/{token}", response_model=ResetInfoOut)
def reset_info(token: str, db: DbSession) -> ResetInfoOut:
    return ResetInfoOut(email=service.reset_info(db, token))


@router.post("/reset-password", response_model=UserOut)
def reset_password(data: ResetPasswordIn, response: Response, db: DbSession) -> UserOut:
    user = service.reset_password(db, data.token, data.password)
    # "You'll stay logged in on this device."
    _set_cookie(response, service.start_session(db, user, remember=False))
    db.commit()
    return service.to_out(db, user)
