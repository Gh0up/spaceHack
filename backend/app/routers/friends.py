from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.deps import get_current_user
from app.models.friendship import Friendship
from app.models.user import User
from app.schemas.friendship import (
    FriendRequestCreate,
    FriendRequestOut,
    FriendshipStatusOut,
    FriendRespondIn,
)
from app.schemas.user import UserPublicOut

router = APIRouter(prefix="/friends", tags=["friends"])


def _pair(first: UUID, second: UUID):
    return or_(
        and_(Friendship.from_user_id == first, Friendship.to_user_id == second),
        and_(Friendship.from_user_id == second, Friendship.to_user_id == first),
    )


async def _user_or_404(db: AsyncSession, user_id: UUID) -> User:
    user = await db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return user


async def _request_or_404(db: AsyncSession, request_id: UUID) -> Friendship:
    request = (
        await db.execute(select(Friendship).where(Friendship.id == request_id))
    ).scalar_one_or_none()
    if request is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Friend request not found")
    return request


async def _reload_request(db: AsyncSession, request_id: UUID) -> Friendship:
    return (
        await db.execute(select(Friendship).where(Friendship.id == request_id))
    ).scalar_one()


@router.get("", response_model=list[UserPublicOut])
async def list_friends(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(Friendship).where(
                Friendship.status == "accepted",
                or_(Friendship.from_user_id == user.id, Friendship.to_user_id == user.id),
            )
        )
    ).scalars().all()

    friend_ids = {
        row.to_user_id if row.from_user_id == user.id else row.from_user_id for row in rows
    }
    if not friend_ids:
        return []

    friends = (
        await db.execute(
            select(User).where(User.id.in_(friend_ids)).order_by(User.username.asc())
        )
    ).scalars().all()
    return [UserPublicOut.model_validate(friend) for friend in friends]


@router.get("/search", response_model=list[UserPublicOut])
async def search_users(
    q: str = Query(min_length=1, max_length=50),
    limit: int = Query(default=20, ge=1, le=50),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    escaped = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    pattern = f"%{escaped}%"
    users = (
        await db.execute(
            select(User)
            .where(
                User.id != user.id,
                or_(
                    User.username.ilike(pattern, escape="\\"),
                    User.display_name.ilike(pattern, escape="\\"),
                ),
            )
            .order_by(User.username.asc())
            .limit(limit)
        )
    ).scalars().all()
    return [UserPublicOut.model_validate(item) for item in users]


@router.get("/requests", response_model=list[FriendRequestOut])
async def incoming_requests(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(Friendship)
            .where(Friendship.to_user_id == user.id, Friendship.status == "pending")
            .order_by(Friendship.created_at.desc())
        )
    ).scalars().all()
    return list(rows)


@router.get("/requests/outgoing", response_model=list[FriendRequestOut])
async def outgoing_requests(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(Friendship)
            .where(Friendship.from_user_id == user.id, Friendship.status == "pending")
            .order_by(Friendship.created_at.desc())
        )
    ).scalars().all()
    return list(rows)


@router.post(
    "/requests",
    response_model=FriendRequestOut,
    status_code=status.HTTP_201_CREATED,
)
async def send_request(
    payload: FriendRequestCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if payload.to_user_id == user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot add yourself as a friend"
        )
    await _user_or_404(db, payload.to_user_id)

    existing = (
        await db.execute(select(Friendship).where(_pair(user.id, payload.to_user_id)))
    ).scalars().all()

    for row in existing:
        if row.status == "accepted":
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Already friends")
        if row.status == "pending":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT, detail="Friend request already exists"
            )

    for row in existing:
        if row.status == "declined":
            await db.delete(row)
    await db.flush()

    request = Friendship(from_user_id=user.id, to_user_id=payload.to_user_id, status="pending")
    db.add(request)
    await db.commit()
    return await _reload_request(db, request.id)


async def _respond(db: AsyncSession, user: User, request_id: UUID, accept: bool) -> Friendship:
    request = await _request_or_404(db, request_id)
    if request.to_user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Only the recipient can respond"
        )
    if request.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Friend request already handled"
        )

    request.status = "accepted" if accept else "declined"
    await db.commit()
    return await _reload_request(db, request.id)


@router.post("/requests/{request_id}/accept", response_model=FriendRequestOut)
async def accept_request(
    request_id: UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await _respond(db, user, request_id, accept=True)


@router.post("/requests/{request_id}/decline", response_model=FriendRequestOut)
async def decline_request(
    request_id: UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await _respond(db, user, request_id, accept=False)


@router.post("/requests/{request_id}/respond", response_model=FriendRequestOut)
async def respond_to_request(
    request_id: UUID,
    payload: FriendRespondIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await _respond(db, user, request_id, accept=payload.accept)


@router.delete("/requests/{request_id}", status_code=status.HTTP_204_NO_CONTENT)
async def cancel_request(
    request_id: UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    request = await _request_or_404(db, request_id)
    if request.from_user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Only the sender can cancel"
        )
    if request.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Friend request already handled"
        )

    await db.delete(request)
    await db.commit()
    return None


@router.delete("/{friend_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_friend(
    friend_id: UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(Friendship).where(
                Friendship.status == "accepted",
                _pair(user.id, friend_id),
            )
        )
    ).scalars().all()
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Friendship not found")

    for row in rows:
        await db.delete(row)
    await db.commit()
    return None


@router.get("/status/{user_id}", response_model=FriendshipStatusOut)
async def friendship_status(
    user_id: UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if user_id == user.id:
        return FriendshipStatusOut(status="self")
    await _user_or_404(db, user_id)

    rows = (
        await db.execute(select(Friendship).where(_pair(user.id, user_id)))
    ).scalars().all()

    if any(row.status == "accepted" for row in rows):
        return FriendshipStatusOut(status="friends")
    pending = [row for row in rows if row.status == "pending"]
    if pending:
        request = pending[0]
        return FriendshipStatusOut(
            status="pending" if request.from_user_id == user.id else "incoming"
        )
    return FriendshipStatusOut(status="none")


