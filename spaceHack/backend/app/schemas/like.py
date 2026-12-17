from pydantic import BaseModel

from app.schemas.user import UserPublicOut


class LikeStateOut(BaseModel):
    liked: bool
    likes_count: int


class LikeListOut(BaseModel):
    items: list[UserPublicOut]
    total: int
    limit: int
    offset: int
