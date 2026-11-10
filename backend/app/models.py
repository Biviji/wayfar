"""Imports every model so Alembic and the tests see the full schema."""

from app.core.db import Base
from app.modules.auth.models import EmailCode, PasswordReset, User, UserSession
from app.modules.mail.models import OutboxMessage
from app.modules.profile.models import TravelProfile
from app.modules.visa.models import DestinationPolicy, VisaRule

__all__ = [
    "Base",
    "EmailCode",
    "OutboxMessage",
    "PasswordReset",
    "TravelProfile",
    "User",
    "UserSession",
    "VisaRule",
    "DestinationPolicy",
]
