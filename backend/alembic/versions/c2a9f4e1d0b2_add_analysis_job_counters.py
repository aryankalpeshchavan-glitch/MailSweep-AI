"""add analysis job counters

Revision ID: c2a9f4e1d0b2
Revises: b184b6d3c681
Create Date: 2026-12-03 11:42:00.000000

"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "c2a9f4e1d0b2"
down_revision: str | None = "b184b6d3c681"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "analysis_jobs",
        sa.Column("messages_retrieved", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "analysis_jobs",
        sa.Column("messages_skipped", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "analysis_jobs",
        sa.Column("messages_classified", sa.Integer(), nullable=False, server_default="0"),
    )


def downgrade() -> None:
    op.drop_column("analysis_jobs", "messages_classified")
    op.drop_column("analysis_jobs", "messages_skipped")
    op.drop_column("analysis_jobs", "messages_retrieved")
