"""add 6-digit email confirmation code and attempt counters

Revision ID: e7c1f2a3b4d5
Revises: d4e6f8a9c123
Create Date: 2026-12-17 10:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'e7c1f2a3b4d5'
down_revision: Union[str, Sequence[str], None] = 'd4e6f8a9c123'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'email_confirm_tokens',
        sa.Column('code', sa.String(length=6), nullable=True),
    )
    op.add_column(
        'email_confirm_tokens',
        sa.Column('code_expires_at', sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        'email_confirm_tokens',
        sa.Column('attempts', sa.Integer(), server_default=sa.text('0'), nullable=False),
    )
    op.create_index(
        op.f('ix_email_confirm_tokens_code'),
        'email_confirm_tokens',
        ['code'],
        unique=False,
    )
    op.add_column(
        'password_reset_tokens',
        sa.Column('attempts', sa.Integer(), server_default=sa.text('0'), nullable=False),
    )


def downgrade() -> None:
    op.drop_column('password_reset_tokens', 'attempts')
    op.drop_index(op.f('ix_email_confirm_tokens_code'), table_name='email_confirm_tokens')
    op.drop_column('email_confirm_tokens', 'attempts')
    op.drop_column('email_confirm_tokens', 'code_expires_at')
    op.drop_column('email_confirm_tokens', 'code')
