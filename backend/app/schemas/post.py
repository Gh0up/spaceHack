from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field, model_validator


class PostCreate(BaseModel):
    text: str | None = Field(default=None, max_length=2000)


class PostOut(BaseModel):
    id: UUID
    author_id: UUID
    text: str | None
    image_url: str | None
    created_at: datetime

    # удобно отдавать и автора
    author_username: str | None = None
    author_display_name: str | None = None
    author_avatar_url: str | None = None

    # счётчики из модулей лайков/комментариев
    likes_count: int = 0
    comments_count: int = 0
    liked_by_me: bool = False

    model_config = {"from_attributes": True}


class FeedOut(BaseModel):
    items: list[PostOut]
    total: int
    limit: int
    offset: int