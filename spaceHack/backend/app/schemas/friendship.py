from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel

from app.schemas.user import UserPublicOut


FriendRequestStatus = Literal["pending", "accepted", "declined"]
FriendshipStatus = Literal["self", "none", "pending", "incoming", "friends"]


class FriendRequestCreate(BaseModel):
    to_user_id: UUID


class FriendRespondIn(BaseModel):
    accept: bool


class FriendRequestOut(BaseModel):
    id: UUID
    from_user_id: UUID
    to_user_id: UUID
    status: FriendRequestStatus
    created_at: datetime
    updated_at: datetime

    from_user: UserPublicOut | None = None
    to_user: UserPublicOut | None = None

    model_config = {"from_attributes": True}


class FriendshipStatusOut(BaseModel):
    status: FriendshipStatus

