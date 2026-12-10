"""designed emails: the html version next to the plain text

Revision ID: a1c4e7b20d95
Revises: 3d73674ba905
Create Date: 2026-12-10 14:20:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a1c4e7b20d95"
down_revision: str | Sequence[str] | None = "3d73674ba905"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    with op.batch_alter_table("mail_outbox", schema=None) as batch_op:
        batch_op.add_column(sa.Column("html", sa.Text(), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    with op.batch_alter_table("mail_outbox", schema=None) as batch_op:
        batch_op.drop_column("html")
