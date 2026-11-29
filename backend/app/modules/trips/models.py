from datetime import date, datetime

from sqlalchemy import Boolean, Date, ForeignKey, String, Text, UniqueConstraint, true
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, IdMixin, utcnow


class Trip(Base, IdMixin):
    """A trip to one destination country. A draft until it has dates and planning is done."""

    __tablename__ = "trips"

    owner_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(80))
    destination: Mapped[str] = mapped_column(String(2))  # ISO-2 country code
    start_date: Mapped[date | None] = mapped_column(Date, default=None)
    end_date: Mapped[date | None] = mapped_column(Date, default=None)
    notes: Mapped[str | None] = mapped_column(Text, default=None)
    # False while the trip is still in the create → organize → plan steps (it stays a draft)
    planning_done: Mapped[bool] = mapped_column(Boolean, default=True, server_default=true())
    # the traveller's own cover photo (stored file); None: the destination's default photo
    cover_key: Mapped[str | None] = mapped_column(String(200), default=None)
    # private: only the owner (and companions) · followers: people who follow the owner ·
    # public: everyone
    visibility: Mapped[str] = mapped_column(String(10), default="private")
    # when the journal was published as the trip's public recap (null: only the owner sees it)
    published_at: Mapped[datetime | None] = mapped_column(default=None)
    # others who can see the trip on the owner's profile may copy its itinerary
    allow_copy: Mapped[bool] = mapped_column(Boolean, default=True, server_default=true())
    created_at: Mapped[datetime] = mapped_column(default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(default=utcnow, onupdate=utcnow)


class TripMember(Base, IdMixin):
    """A travel companion on someone's trip: sees the plan and bookings; editors change them.
    The owner has no member row: `Trip.owner_id` says who owns the trip."""

    __tablename__ = "trip_members"
    __table_args__ = (UniqueConstraint("trip_id", "user_id"),)

    trip_id: Mapped[str] = mapped_column(ForeignKey("trips.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    role: Mapped[str] = mapped_column(String(10))  # editor | viewer
    created_at: Mapped[datetime] = mapped_column(default=utcnow)


class TripInvite(Base, IdMixin):
    """An invite sent by email and not answered yet. The link holds a random token; only its
    hash is stored. Accepting needs an account with the invited address."""

    __tablename__ = "trip_invites"
    __table_args__ = (UniqueConstraint("trip_id", "email"),)

    trip_id: Mapped[str] = mapped_column(ForeignKey("trips.id", ondelete="CASCADE"), index=True)
    email: Mapped[str] = mapped_column(String(320), index=True)
    role: Mapped[str] = mapped_column(String(10))  # editor | viewer
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    invited_by: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    expires_at: Mapped[datetime] = mapped_column()
    created_at: Mapped[datetime] = mapped_column(default=utcnow)
