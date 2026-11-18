"""visa rule forms (arrival cards and declarations to fill in before arriving)

Revision ID: c7e1a9f04b21
Revises: b4d5ea5dfcc0
Create Date: 2026-11-19 10:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c7e1a9f04b21"
down_revision: str | Sequence[str] | None = "b4d5ea5dfcc0"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "visa_rules",
        sa.Column("forms", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("visa_rules", "forms")
