from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.deps import get_current_user
from app.models.like import Like
from app.models.post import Post
from app.models.user import User
from app.schemas.like import LikeListOut, LikeStateOut
from app.schemas.user import UserPublicOut

router = APIRouter(tags=["likes"])


async def _post_or_404(db: AsyncSession, post_id: UUID) -> Post:
    post = await db.get(Post, post_id)
    if post is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    return post


async def _likes_count(db: AsyncSession, post_id: UUID) -> int:
    return (
        await db.execute(select(func.count()).select_from(Like).where(Like.post_id == post_id))
    ).scalar_one()


@router.post("/posts/{post_id}/like", response_model=LikeStateOut)
async def like_post(
    post_id: UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _post_or_404(db, post_id)

    existing = (
        await db.execute(select(Like).where(Like.post_id == post_id, Like.user_id == user.id))
    ).scalar_one_or_none()
    if existing is None:
        db.add(Like(post_id=post_id, user_id=user.id))
        await db.commit()

    return LikeStateOut(liked=True, likes_count=await _likes_count(db, post_id))


@router.delete("/posts/{post_id}/like", response_model=LikeStateOut)
async def unlike_post(
    post_id: UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _post_or_404(db, post_id)

    existing = (
        await db.execute(select(Like).where(Like.post_id == post_id, Like.user_id == user.id))
    ).scalar_one_or_none()
    if existing is not None:
        await db.delete(existing)
        await db.commit()

    return LikeStateOut(liked=False, likes_count=await _likes_count(db, post_id))


@router.get("/posts/{post_id}/likes", response_model=LikeListOut)
async def list_likes(
    post_id: UUID,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    await _post_or_404(db, post_id)

    total = await _likes_count(db, post_id)
    rows = (
        await db.execute(
            select(Like)
            .where(Like.post_id == post_id)
            .order_by(Like.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
    ).scalars().all()

    return LikeListOut(
        items=[UserPublicOut.model_validate(like.user) for like in rows if like.user],
        total=total,
        limit=limit,
        offset=offset,
    )
