from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class CommentCreate(BaseModel):
    text: str = Field(min_length=1, max_length=1000)


class CommentOut(BaseModel):
    id: UUID
    post_id: UUID
    author_id: UUID
    text: str
    created_at: datetime

    author_username: str | None = None
    author_display_name: str | None = None
    author_avatar_url: str | None = None


class CommentListOut(BaseModel):
    items: list[CommentOut]
    total: int
    limit: int
    offset: int

