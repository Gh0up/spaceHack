from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.deps import get_current_user
from app.models.comment import Comment
from app.models.post import Post
from app.models.user import User
from app.schemas.comment import (
    CommentCreate,
    CommentListOut,
    CommentOut,
    CommentReplyOut,
)

router = APIRouter(tags=["comments"])


def _to_out(
    comment: Comment,
    parent: Comment | None = None,
    replies_count: int = 0,
) -> CommentOut:
    author = comment.author
    return CommentOut(
        id=comment.id,
        post_id=comment.post_id,
        author_id=comment.author_id,
        text=comment.text,
        created_at=comment.created_at,
        author_username=author.username if author else None,
        author_display_name=author.display_name if author else None,
        author_avatar_url=author.avatar_url if author else None,
        parent_id=comment.parent_id,
        reply_to_comment_id=comment.parent_id,
        replies_count=replies_count,
        reply_to=(
            CommentReplyOut(
                comment_id=parent.id,
                author_id=parent.author_id,
                author_username=parent.author.username if parent.author else None,
                author_display_name=parent.author.display_name if parent.author else None,
            )
            if parent is not None
            else None
        ),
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
        items=await _serialize(db, list(comments)),
        total=total,
        limit=limit,
        offset=offset,
    )


async def _comment_or_404(db: AsyncSession, comment_id: UUID) -> Comment:
    comment = (
        await db.execute(select(Comment).where(Comment.id == comment_id))
    ).scalar_one_or_none()
    if comment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")
    return comment


async def _serialize(db: AsyncSession, comments: list[Comment]) -> list[CommentOut]:
    """Собирает ответы и счётчики двумя запросами, без N+1."""
    if not comments:
        return []

    parent_ids = {comment.parent_id for comment in comments if comment.parent_id is not None}
    parents: dict[UUID, Comment] = {}
    if parent_ids:
        rows = (
            await db.execute(select(Comment).where(Comment.id.in_(parent_ids)))
        ).scalars().all()
        parents = {parent.id: parent for parent in rows}

    rows = await db.execute(
        select(Comment.parent_id, func.count(Comment.id))
        .where(Comment.parent_id.in_([comment.id for comment in comments]))
        .group_by(Comment.parent_id)
    )
    reply_counts = {
        parent_id: count for parent_id, count in rows.all() if parent_id is not None
    }

    return [
        _to_out(
            comment,
            parents.get(comment.parent_id) if comment.parent_id is not None else None,
            reply_counts.get(comment.id, 0),
        )
        for comment in comments
    ]


async def _create_comment(
    db: AsyncSession,
    post_id: UUID,
    user: User,
    text: str,
    parent_id: UUID | None,
) -> CommentOut:
    parent: Comment | None = None
    if parent_id is not None:
        parent = (
            await db.execute(select(Comment).where(Comment.id == parent_id))
        ).scalar_one_or_none()
        if parent is None or parent.post_id != post_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Parent comment not found in this post",
            )

    comment = Comment(
        post_id=post_id,
        author_id=user.id,
        text=text,
        parent_id=parent_id,
    )
    db.add(comment)
    await db.commit()

    comment = (
        await db.execute(select(Comment).where(Comment.id == comment.id))
    ).scalar_one()
    return _to_out(comment, parent)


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

    return await _create_comment(db, post_id, user, text, payload.target_comment_id)


@router.post(
    "/comments/{comment_id}/replies",
    response_model=CommentOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_reply(
    comment_id: UUID,
    payload: CommentCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    parent = await _comment_or_404(db, comment_id)

    text = payload.text.strip()
    if not text:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Comment is empty")

    return await _create_comment(db, parent.post_id, user, text, parent.id)


@router.get("/comments/{comment_id}/replies", response_model=CommentListOut)
async def list_replies(
    comment_id: UUID,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    await _comment_or_404(db, comment_id)

    total = (
        await db.execute(
            select(func.count()).select_from(Comment).where(Comment.parent_id == comment_id)
        )
    ).scalar_one()
    replies = (
        await db.execute(
            select(Comment)
            .where(Comment.parent_id == comment_id)
            .order_by(Comment.created_at.asc())
            .limit(limit)
            .offset(offset)
        )
    ).scalars().all()

    return CommentListOut(
        items=await _serialize(db, list(replies)),
        total=total,
        limit=limit,
        offset=offset,
    )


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

