from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.deps import get_current_user
from app.models.comment import Comment
from app.models.post import Post
from app.models.user import User
from app.schemas.comment import CommentCreate, CommentListOut, CommentOut

router = APIRouter(tags=["comments"])


def _to_out(comment: Comment) -> CommentOut:
    return CommentOut(
        id=comment.id,
        post_id=comment.post_id,
        author_id=comment.author_id,
        text=comment.text,
        created_at=comment.created_at,
        author_username=comment.author.username if comment.author else None,
        author_display_name=comment.author.display_name if comment.author else None,
        author_avatar_url=comment.author.avatar_url if comment.author else None,
    )


async def _post_or_404(db: AsyncSession, post_id: UUID) -> Post:
    post = await db.get(Post, post_id)
    if post is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    return post


@router.get("/posts/{post_id}/comments", response_model=CommentListOut)
async def list_comments(
    post_id: UUID,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    await _post_or_404(db, post_id)

    total = (
        await db.execute(
            select(func.count()).select_from(Comment).where(Comment.post_id == post_id)
        )
    ).scalar_one()
    comments = (
        await db.execute(
            select(Comment)
            .where(Comment.post_id == post_id)
            .order_by(Comment.created_at.asc())
            .limit(limit)
            .offset(offset)
        )
    ).scalars().all()

    return CommentListOut(
        items=[_to_out(comment) for comment in comments],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.post(
    "/posts/{post_id}/comments",
    response_model=CommentOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_comment(
    post_id: UUID,
    payload: CommentCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _post_or_404(db, post_id)

    text = payload.text.strip()
    if not text:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Comment is empty")

    comment = Comment(post_id=post_id, author_id=user.id, text=text)
    db.add(comment)
    await db.commit()

    comment = (
        await db.execute(select(Comment).where(Comment.id == comment.id))
    ).scalar_one()
    return _to_out(comment)


@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_comment(
    comment_id: UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    comment = await db.get(Comment, comment_id)
    if comment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")

    post = await db.get(Post, comment.post_id)
    is_author = comment.author_id == user.id
    is_post_author = post is not None and post.author_id == user.id
    if not (is_author or is_post_author):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")

    await db.delete(comment)
    await db.commit()
    return None

