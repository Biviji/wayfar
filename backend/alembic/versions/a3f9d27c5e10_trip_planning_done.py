"""trip planning_done (a trip stays a draft until its planning steps are saved)

Revision ID: a3f9d27c5e10
Revises: c7e1a9f04b21
Create Date: 2026-11-19 12:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a3f9d27c5e10"
down_revision: str | Sequence[str] | None = "c7e1a9f04b21"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema. Existing trips count as planned, so none of them moves to Drafts."""
    op.add_column(
        "trips",
        sa.Column("planning_done", sa.Boolean(), nullable=False, server_default=sa.true()),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("trips", "planning_done")
