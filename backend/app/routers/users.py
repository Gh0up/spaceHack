from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.deps import get_current_user, get_optional_user
from app.models.comment import Comment
from app.models.friendship import Friendship
from app.models.like import Like
from app.models.post import Post
from app.models.user import User
from app.schemas.post import PostOut
from app.schemas.user import (
    ProfileStatsOut,
    UserOut,
    UserProfileOut,
    UserPublicOut,
    UserUpdate,
)
from app.services.storage import ALLOWED_IMAGE_TYPES, MAX_AVATAR_SIZE, save_avatar

router = APIRouter(prefix="/users", tags=["users"])


def _pair(first: UUID, second: UUID):
    return or_(
        and_(Friendship.from_user_id == first, Friendship.to_user_id == second),
        and_(Friendship.from_user_id == second, Friendship.to_user_id == first),
    )


async def _friend_ids(db: AsyncSession, user_id: UUID) -> set[UUID]:
    rows = (
        await db.execute(
            select(Friendship).where(
                Friendship.status == "accepted",
                or_(Friendship.from_user_id == user_id, Friendship.to_user_id == user_id),
            )
        )
    ).scalars().all()
    return {
        row.to_user_id if row.from_user_id == user_id else row.from_user_id for row in rows
    }


async def _relation(db: AsyncSession, viewer: User | None, target_id: UUID) -> str:
    if viewer is None:
        return "none"
    if viewer.id == target_id:
        return "self"
    rows = (
        await db.execute(select(Friendship).where(_pair(viewer.id, target_id)))
    ).scalars().all()
    if any(row.status == "accepted" for row in rows):
        return "friend"
    for row in rows:
        if row.status == "pending":
            return "outgoing" if row.from_user_id == viewer.id else "incoming"
    return "none"



@router.get("/me", response_model=UserOut)
async def get_me(user: User = Depends(get_current_user)):
    return user


@router.patch("/me", response_model=UserOut)
async def update_me(
    payload: UserUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if payload.display_name is not None:
        user.display_name = payload.display_name
    if payload.bio is not None:
        user.bio = payload.bio
    await db.commit()
    await db.refresh(user)
    return user


@router.post("/me/avatar", response_model=UserOut)
async def upload_avatar(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported content type: {file.content_type}",
        )
    data = await file.read()
    if len(data) > MAX_AVATAR_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Avatar too large (max 5 MB)",
        )
    url = save_avatar(data, file.content_type)
    user.avatar_url = url
    await db.commit()
    await db.refresh(user)
    return user


@router.get("/{user_id}/profile", response_model=UserProfileOut)
async def get_user_profile(
    user_id: UUID,
    # Профиль отдаёт столько же постов, сколько лента за один запрос (le=100),
    # иначе клиент с limit=100 получает 422 и ошибочно считает профиль отсутствующим.
    limit: int = Query(default=20, ge=1, le=100),
    friends_limit: int = Query(default=50, ge=0, le=100),
    viewer: User | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    target = await db.get(User, user_id)
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    friend_ids = await _friend_ids(db, target.id)
    viewer_friend_ids = await _friend_ids(db, viewer.id) if viewer else set()
    relation = await _relation(db, viewer, target.id)

    total_posts = (
        await db.execute(select(func.count()).select_from(Post).where(Post.author_id == target.id))
    ).scalar_one()
    total_likes = (
        await db.execute(
            select(func.count())
            .select_from(Like)
            .join(Post, Post.id == Like.post_id)
            .where(Post.author_id == target.id)
        )
    ).scalar_one()

    posts = (
        await db.execute(
            select(Post)
            .where(Post.author_id == target.id)
            .order_by(Post.created_at.desc())
            .limit(limit)
        )
    ).scalars().all()
    post_ids = [post.id for post in posts]

    likes: dict[UUID, int] = {}
    comments: dict[UUID, int] = {}
    liked: set[UUID] = set()
    if post_ids:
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
        if viewer is not None:
            liked_rows = await db.execute(
                select(Like.post_id).where(
                    Like.user_id == viewer.id,
                    Like.post_id.in_(post_ids),
                )
            )
            liked = set(liked_rows.scalars().all())

    post_items = [
        PostOut(
            id=post.id,
            author_id=post.author_id,
            text=post.text,
            image_url=post.image_url,
            created_at=post.created_at,
            author_username=post.author.username if post.author else None,
            author_display_name=post.author.display_name if post.author else None,
            author_avatar_url=post.author.avatar_url if post.author else None,
            likes_count=likes.get(post.id, 0),
            comments_count=comments.get(post.id, 0),
            liked_by_me=post.id in liked,
        )
        for post in posts
    ]

    friends: list[UserPublicOut] = []
    if friend_ids and friends_limit:
        users = (
            await db.execute(
                select(User)
                .where(User.id.in_(friend_ids))
                .order_by(User.username.asc())
                .limit(friends_limit)
            )
        ).scalars().all()
        friends = [UserPublicOut.model_validate(user) for user in users]

    return UserProfileOut(
        person=UserPublicOut.model_validate(target),
        relation=relation,
        mutual_friends=len(friend_ids & viewer_friend_ids),
        stats=ProfileStatsOut(
            posts=total_posts,
            friends=len(friend_ids),
            likes=total_likes,
        ),
        posts=post_items,
        friends=friends,
    )


@router.get("/{user_id}", response_model=UserPublicOut)
async def get_user(user_id: UUID, db: AsyncSession = Depends(get_db)):
    user = await db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return user