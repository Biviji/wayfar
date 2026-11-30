"""mail delivery: when each queued email was sent, and its retries

Revision ID: 9e4f1b2c7d30
Revises: c7d2e9f41a08
Create Date: 2026-11-30 12:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "9e4f1b2c7d30"
down_revision: str | Sequence[str] | None = "c7d2e9f41a08"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    with op.batch_alter_table("mail_outbox") as batch:
        batch.add_column(sa.Column("sent_at", sa.DateTime(timezone=True), nullable=True))
        batch.add_column(sa.Column("attempts", sa.Integer(), server_default="0", nullable=False))
        batch.add_column(sa.Column("next_try_at", sa.DateTime(timezone=True), nullable=True))
        batch.add_column(sa.Column("last_error", sa.String(length=300), nullable=True))
        batch.create_index("ix_mail_outbox_sent_at", ["sent_at"])
    # what was queued before this release was only ever read in the dev inbox: don't send it
    op.execute("UPDATE mail_outbox SET sent_at = created_at")


def downgrade() -> None:
    """Downgrade schema."""
    with op.batch_alter_table("mail_outbox") as batch:
        batch.drop_index("ix_mail_outbox_sent_at")
        batch.drop_column("last_error")
        batch.drop_column("next_try_at")
        batch.drop_column("attempts")
        batch.drop_column("sent_at")
