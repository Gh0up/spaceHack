from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


CardTemplate = Literal["cosmic", "retro", "minimal"]


class CardCreate(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    subtitle: str | None = Field(default=None, max_length=200)
    template: CardTemplate = "cosmic"


class CardOut(BaseModel):
    id: UUID
    owner_id: UUID
    title: str
    subtitle: str | None
    template: CardTemplate
    image_url: str
    created_at: datetime

    owner_username: str | None = None
    owner_display_name: str | None = None
    owner_avatar_url: str | None = None


class CardListOut(BaseModel):
    items: list[CardOut]
    total: int
    limit: int
    offset: int

