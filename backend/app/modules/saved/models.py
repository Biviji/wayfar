from datetime import datetime

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, utcnow


class SavedDestination(Base):
    """A country a traveller saved to plan a trip there later."""

    __tablename__ = "saved_destinations"

    user_id: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    country: Mapped[str] = mapped_column(String(2), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(default=utcnow)
