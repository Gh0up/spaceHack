from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.deps import get_current_user, get_optional_user
from app.models.comment import Comment
from app.models.like import Like
from app.models.post import Post
from app.models.user import User
from app.schemas.post import FeedOut, PostOut
from app.services.storage import ALLOWED_IMAGE_TYPES, MAX_AVATAR_SIZE, save_post_image

router = APIRouter(prefix="/posts", tags=["posts"])
feed_router = APIRouter(tags=["feed"])


def _to_out(
    post: Post,
    likes_count: int = 0,
    comments_count: int = 0,
    liked_by_me: bool = False,
) -> PostOut:
    return PostOut(
        id=post.id,
        author_id=post.author_id,
        text=post.text,
        image_url=post.image_url,
        created_at=post.created_at,
        author_username=post.author.username if post.author else None,
        author_display_name=post.author.display_name if post.author else None,
        author_avatar_url=post.author.avatar_url if post.author else None,
        likes_count=likes_count,
        comments_count=comments_count,
        liked_by_me=liked_by_me,
    )


async def _engagement(
    db: AsyncSession,
    post_ids: list[UUID],
    user_id: UUID | None,
) -> tuple[dict[UUID, int], dict[UUID, int], set[UUID]]:
    if not post_ids:
        return {}, {}, set()

    like_rows = await db.execute(
        select(Like.post_id, func.count(Like.id))
        .where(Like.post_id.in_(post_ids))
        .group_by(Like.post_id)
    )
    likes = {post_id: count for post_id, count in like_rows.all()}

    comment_rows = await db.execute(
        select(Comment.post_id, func.count(Comment.id))
        .where(Comment.post_id.in_(post_ids))
        .group_by(Comment.post_id)
    )
    comments = {post_id: count for post_id, count in comment_rows.all()}

    liked: set[UUID] = set()
    if user_id is not None:
        liked_rows = await db.execute(
            select(Like.post_id).where(
                Like.user_id == user_id,
                Like.post_id.in_(post_ids),
            )
        )
        liked = set(liked_rows.scalars().all())

    return likes, comments, liked


@router.post("", response_model=PostOut, status_code=status.HTTP_201_CREATED)
async def create_post(
    text: str | None = Form(default=None),
    file: UploadFile | None = File(default=None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not text and file is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Post must contain text or image")

    image_url: str | None = None
    if file is not None:
        if file.content_type not in ALLOWED_IMAGE_TYPES:
            raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="Unsupported image type")
        data = await file.read()
        if len(data) > MAX_AVATAR_SIZE:
            raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Image too large")
        image_url = save_post_image(data, file.content_type)

    post = Post(author_id=user.id, text=text, image_url=image_url)
    db.add(post)
    await db.commit()
    await db.refresh(post)
    post = (await db.execute(select(Post).where(Post.id == post.id))).scalar_one()
    return _to_out(post)


@feed_router.get("/feed", response_model=FeedOut)
async def get_feed(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    user: User | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    total = (await db.execute(select(func.count()).select_from(Post))).scalar_one()
    result = await db.execute(
        select(Post).order_by(Post.created_at.desc()).limit(limit).offset(offset)
    )
    posts = result.scalars().all()
    likes, comments, liked = await _engagement(
        db, [post.id for post in posts], user.id if user else None
    )
    return FeedOut(
        items=[
            _to_out(
                post,
                likes_count=likes.get(post.id, 0),
                comments_count=comments.get(post.id, 0),
                liked_by_me=post.id in liked,
            )
            for post in posts
        ],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/{post_id}", response_model=PostOut)
async def get_post(
    post_id: UUID,
    user: User | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    post = await db.get(Post, post_id)
    if post is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")

    likes, comments, liked = await _engagement(
        db, [post.id], user.id if user else None
    )
    return _to_out(
        post,
        likes_count=likes.get(post.id, 0),
        comments_count=comments.get(post.id, 0),
        liked_by_me=post.id in liked,
    )


@router.delete("/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_post(
    post_id: UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    post = await db.get(Post, post_id)
    if post is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    if post.author_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not the author")
    await db.delete(post)
    await db.commit()
    return None