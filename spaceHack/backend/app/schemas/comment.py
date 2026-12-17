from datetime import datetime
from uuid import UUID

from pydantic import AliasChoices, BaseModel, Field


class CommentReplyIn(BaseModel):
    """Ссылка на комментарий, на который отвечают."""

    comment_id: UUID = Field(
        validation_alias=AliasChoices("comment_id", "commentId", "id")
    )


class CommentCreate(BaseModel):
    text: str = Field(min_length=1, max_length=1000)
    # Новый контракт: id родительского комментария.
    reply_to_comment_id: UUID | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "reply_to_comment_id",
            "replyToCommentId",
            "parent_id",
            "parent_comment_id",
        ),
    )
    # Совместимость с фронтендом, который присылает объект reply_to.
    reply_to: CommentReplyIn | None = Field(
        default=None,
        validation_alias=AliasChoices("reply_to", "replyTo"),
    )

    @property
    def target_comment_id(self) -> UUID | None:
        if self.reply_to_comment_id is not None:
            return self.reply_to_comment_id
        return self.reply_to.comment_id if self.reply_to else None


class CommentReplyOut(BaseModel):
    """Данные исходного комментария для пометки «ответ @username»."""

    comment_id: UUID
    author_id: UUID | None = None
    author_username: str | None = None
    author_display_name: str | None = None


class CommentOut(BaseModel):
    id: UUID
    post_id: UUID
    author_id: UUID
    text: str
    created_at: datetime

    author_username: str | None = None
    author_display_name: str | None = None
    author_avatar_url: str | None = None

    # Ответ на комментарий.
    parent_id: UUID | None = None
    reply_to_comment_id: UUID | None = None
    replies_count: int = 0
    reply_to: CommentReplyOut | None = None


class CommentListOut(BaseModel):
    items: list[CommentOut]
    total: int
    limit: int
    offset: int


