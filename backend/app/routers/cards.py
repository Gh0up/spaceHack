import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.deps import get_current_user
from app.models.card import Card
from app.models.user import User
from app.schemas.card import CardCreate, CardListOut, CardOut
from app.services.card_generation import generate_card_image
from app.services.storage import save_card_image

log = logging.getLogger(__name__)

router = APIRouter(prefix="/cards", tags=["cards"])


def _to_out(card: Card) -> CardOut:
    return CardOut(
        id=card.id,
        owner_id=card.owner_id,
        title=card.title,
        subtitle=card.subtitle,
        template=card.template,
        image_url=card.image_url,
        created_at=card.created_at,
        owner_username=card.owner.username if card.owner else None,
        owner_display_name=card.owner.display_name if card.owner else None,
        owner_avatar_url=card.owner.avatar_url if card.owner else None,
    )


@router.post("", response_model=CardOut, status_code=status.HTTP_201_CREATED)
async def create_card(
    payload: CardCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Title is empty")
    subtitle = (payload.subtitle or "").strip() or None

    try:
        image = generate_card_image(title, subtitle, payload.template)
    except Exception as exc:  # noqa: BLE001 - наружу отдаём понятную ошибку
        log.exception("Card generation failed")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate card image",
        ) from exc

    image_url = save_card_image(image)
    card = Card(
        owner_id=user.id,
        title=title,
        subtitle=subtitle,
        template=payload.template,
        image_url=image_url,
    )
    db.add(card)
    await db.commit()

    card = (await db.execute(select(Card).where(Card.id == card.id))).scalar_one()
    return _to_out(card)


@router.get("", response_model=CardListOut)
async def list_my_cards(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    total = (
        await db.execute(
            select(func.count()).select_from(Card).where(Card.owner_id == user.id)
        )
    ).scalar_one()
    cards = (
        await db.execute(
            select(Card)
            .where(Card.owner_id == user.id)
            .order_by(Card.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
    ).scalars().all()

    return CardListOut(
        items=[_to_out(card) for card in cards],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/{card_id}", response_model=CardOut)
async def get_card(card_id: UUID, db: AsyncSession = Depends(get_db)):
    card = await db.get(Card, card_id)
    if card is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Card not found")
    return _to_out(card)


@router.delete("/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_card(
    card_id: UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    card = await db.get(Card, card_id)
    if card is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Card not found")
    if card.owner_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not the owner")

    await db.delete(card)
    await db.commit()
    return None

