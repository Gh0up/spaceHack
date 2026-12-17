"""add replies to comments

Revision ID: f2b3c4d5e6a7
Revises: e7c1f2a3b4d5
Create Date: 2026-12-17 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'f2b3c4d5e6a7'
down_revision: Union[str, Sequence[str], None] = 'e7c1f2a3b4d5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('comments', sa.Column('parent_id', sa.UUID(), nullable=True))
    op.create_index(
        op.f('ix_comments_parent_id'),
        'comments',
        ['parent_id'],
        unique=False,
    )
    op.create_foreign_key(
        'fk_comments_parent_id_comments',
        'comments',
        'comments',
        ['parent_id'],
        ['id'],
        ondelete='CASCADE',
    )


def downgrade() -> None:
    op.drop_constraint('fk_comments_parent_id_comments', 'comments', type_='foreignkey')
    op.drop_index(op.f('ix_comments_parent_id'), table_name='comments')
    op.drop_column('comments', 'parent_id')
