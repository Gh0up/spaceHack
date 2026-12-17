from typing import Literal
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field

from app.schemas.post import PostOut


class UserOut(BaseModel):
    id: UUID
    email: EmailStr
    username: str
    display_name: str | None
    bio: str | None
    avatar_url: str | None
    email_confirmed: bool

    model_config = {"from_attributes": True}


class UserPublicOut(BaseModel):
    id: UUID
    username: str
    display_name: str | None
    bio: str | None
    avatar_url: str | None

    model_config = {"from_attributes": True}


class UserUpdate(BaseModel):
    display_name: str | None = Field(default=None, max_length=100)
    bio: str | None = Field(default=None, max_length=500)


class ProfileStatsOut(BaseModel):
    posts: int
    friends: int
    likes: int


class UserProfileOut(BaseModel):
    person: UserPublicOut
    relation: Literal["self", "friend", "incoming", "outgoing", "none"]
    mutual_friends: int
    stats: ProfileStatsOut
    posts: list[PostOut]
    friends: list[UserPublicOut]
