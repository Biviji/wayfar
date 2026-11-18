"""trip cover photo (the traveller's own, instead of the destination's)

Revision ID: e5b8c3a1d742
Revises: a3f9d27c5e10
Create Date: 2026-11-19 14:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "e5b8c3a1d742"
down_revision: str | Sequence[str] | None = "a3f9d27c5e10"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column("trips", sa.Column("cover_key", sa.String(length=200), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("trips", "cover_key")
