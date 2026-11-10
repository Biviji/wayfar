from datetime import date, datetime

from sqlalchemy import JSON, Date, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, utcnow


class TravelProfile(Base):
    """Passport and residence details; the visa checks for every trip are based on these."""

    __tablename__ = "travel_profiles"

    user_id: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    citizenships: Mapped[list[str]] = mapped_column(JSON)  # ISO-2 codes, first = main passport
    passport_expiry: Mapped[date] = mapped_column(Date)
    date_of_birth: Mapped[date | None] = mapped_column(Date, default=None)
    residence: Mapped[str | None] = mapped_column(String(2), default=None)
    home_airport: Mapped[str | None] = mapped_column(String(60), default=None)
    currency: Mapped[str | None] = mapped_column(String(3), default=None)
    updated_at: Mapped[datetime] = mapped_column(default=utcnow, onupdate=utcnow)
