"""Imports every model so Alembic and the tests see the full schema."""

from app.core.db import Base
from app.modules.auth.models import EmailCode, PasswordReset, User, UserSession
from app.modules.bookings.models import Booking
from app.modules.documents.models import TripDocument
from app.modules.itinerary.models import ItineraryItem
from app.modules.journal.models import JournalDay, JournalPhoto
from app.modules.mail.models import OutboxMessage
from app.modules.people.models import Follow, PublicProfile
from app.modules.profile.models import TravelProfile
from app.modules.recap.models import TripComment, TripLike
from app.modules.saved.models import SavedDestination
from app.modules.trips.models import Trip, TripInvite, TripMember
from app.modules.visa.models import DestinationPolicy, VisaRule

__all__ = [
    "Base",
    "Booking",
    "EmailCode",
    "Follow",
    "ItineraryItem",
    "JournalDay",
    "JournalPhoto",
    "PublicProfile",
    "OutboxMessage",
    "PasswordReset",
    "SavedDestination",
    "TravelProfile",
    "Trip",
    "TripComment",
    "TripDocument",
    "TripInvite",
    "TripLike",
    "TripMember",
    "User",
    "UserSession",
    "VisaRule",
    "DestinationPolicy",
]
