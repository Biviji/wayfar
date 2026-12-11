"""travel profile: home airport and currency are gone (nothing used them)

Revision ID: b7d3f0a9c612
Revises: a1c4e7b20d95
Create Date: 2026-12-10 14:50:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "b7d3f0a9c612"
down_revision: str | Sequence[str] | None = "a1c4e7b20d95"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    with op.batch_alter_table("travel_profiles", schema=None) as batch_op:
        batch_op.drop_column("currency")
        batch_op.drop_column("home_airport")


def downgrade() -> None:
    """Downgrade schema (what people had filled in doesn't come back)."""
    with op.batch_alter_table("travel_profiles", schema=None) as batch_op:
        batch_op.add_column(sa.Column("home_airport", sa.String(length=60), nullable=True))
        batch_op.add_column(sa.Column("currency", sa.String(length=3), nullable=True))
