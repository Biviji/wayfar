"""Request/response models. Validation messages are shown to people as-is: write them for humans."""

import re
import unicodedata
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, Field

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]{2,}$")
EMAIL_MESSAGE = "Enter a full email address, like name@example.com"
PASSWORD_MESSAGE = "Use at least 8 characters, including a number"  # noqa: S105 (a message, not a password)


def _strip(v: object) -> object:
    return v.strip() if isinstance(v, str) else v


def _email(v: str) -> str:
    v = v.strip().lower()
    if len(v) > 320 or not EMAIL_RE.match(v):
        raise ValueError(EMAIL_MESSAGE)
    return v


def _password(v: str) -> str:
    if len(v) < 8 or not re.search(r"\d", v):
        raise ValueError(PASSWORD_MESSAGE)
    if len(v) > 128:
        raise ValueError("Use 128 characters or fewer")
    return v


NAME_PUNCTUATION = " .'’-"
NAME_CHARS_MESSAGE = "Use only letters, spaces, hyphens and apostrophes"


def _name(v: str) -> str:
    v = re.sub(r"\s+", " ", v)
    if len(v) < 2:
        raise ValueError("Enter your full name")
    if len(v) > 100:
        raise ValueError("Use 100 characters or fewer")
    # letters in any alphabet (with accents and vowel marks), spaces and . ' ’ - only:
    # no digits, symbols or markup in a name other travellers see
    if not any(unicodedata.category(c).startswith("L") for c in v):
        raise ValueError("Enter your name using letters")
    if not all(unicodedata.category(c)[0] in "LM" or c in NAME_PUNCTUATION for c in v):
        raise ValueError(NAME_CHARS_MESSAGE)
    return v


Email = Annotated[str, BeforeValidator(_strip), AfterValidator(_email)]
NewPassword = Annotated[str, AfterValidator(_password)]
FullName = Annotated[str, BeforeValidator(_strip), AfterValidator(_name)]


def _must_accept(v: bool) -> bool:
    if v is not True:
        raise ValueError("Please agree to the Terms of use to continue")
    return v


class RegisterIn(BaseModel):
    name: FullName
    email: Email
    password: NewPassword
    accept_terms: Annotated[bool, AfterValidator(_must_accept)]
    marketing: bool = False


def _required_password(v: str) -> str:
    if not v:
        raise ValueError("Enter your password")
    if len(v) > 128:
        raise ValueError("Use 128 characters or fewer")
    return v


class LoginIn(BaseModel):
    email: Email
    password: Annotated[str, AfterValidator(_required_password)]
    remember: bool = False


def _code(v: str) -> str:
    v = re.sub(r"\s+", "", v)
    if not re.fullmatch(r"\d{6}", v):
        raise ValueError("Enter the 6-digit code from the email")
    return v


class VerifyEmailIn(BaseModel):
    code: Annotated[str, AfterValidator(_code)]


class ForgotPasswordIn(BaseModel):
    email: Email


class ResetPasswordIn(BaseModel):
    token: str = Field(min_length=10, max_length=200)
    password: NewPassword


class ChangePasswordIn(BaseModel):
    # empty for an account that only signs in with Google or Apple (setting its first password)
    current_password: Annotated[str, Field(max_length=128)] = ""
    new_password: NewPassword


class DeleteAccountIn(BaseModel):
    # empty for an account that only signs in with Google or Apple
    password: Annotated[str, Field(max_length=128)] = ""


class AccountUpdateIn(BaseModel):
    marketing_opt_in: bool | None = None


class UserOut(BaseModel):
    id: str
    email: str
    name: str
    email_verified: bool
    marketing_opt_in: bool
    # false for an account that only signs in with Google or Apple
    has_password: bool
    # the Google/Apple accounts that sign in as this user
    sign_in_with: list[Literal["google", "apple"]]
    # next sign-up step: verify the email, add travel documents, or nothing left to do
    onboarding: Literal["verify_email", "travel_profile", "done"]


class ResendOut(BaseModel):
    """Seconds until another email can be requested (drives "Resend in 0:28")."""

    retry_after: int


class ResetInfoOut(BaseModel):
    email: str
