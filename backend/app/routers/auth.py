import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.deps import get_current_user
from app.models.password_reset import PasswordResetToken
from app.models.user import EmailConfirmToken, RefreshToken, User
from app.schemas.auth import (
    ChangePasswordIn,
    ForgotPasswordIn,
    LoginIn,
    MessageOut,
    RefreshIn,
    RegisterIn,
    RegisterOut,
    ResetPasswordIn,
    TokenPair,
    UserOut,
)
from app.security import (
    create_access_token,
    generate_email_confirm_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)
from app.services.email import send_confirmation_email, send_password_reset_email

router = APIRouter(prefix="/auth", tags=["auth"])


async def _issue_tokens(db: AsyncSession, user: User) -> TokenPair:
    access = create_access_token(subject=user.id)
    raw_refresh, refresh_hash = generate_refresh_token()
    expires = datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_expire_days)
    db.add(RefreshToken(user_id=user.id, token_hash=refresh_hash, expires_at=expires))
    await db.commit()
    return TokenPair(
        access_token=access,
        refresh_token=raw_refresh,
        expires_in=settings.access_token_expire_minutes * 60,
    )


@router.post("/register", response_model=RegisterOut, status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterIn, db: AsyncSession = Depends(get_db)):
    email = payload.email.lower().strip()
    username = payload.username.strip()

    existing = (
        await db.execute(select(User).where((User.email == email) | (User.username == username)))
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email or username already taken")

    user = User(
        email=email,
        username=username,
        display_name=payload.display_name,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    await db.flush()

    token = generate_email_confirm_token()
    expires = datetime.now(timezone.utc) + timedelta(hours=settings.email_confirm_token_expire_hours)
    db.add(EmailConfirmToken(user_id=user.id, token=token, expires_at=expires))
    await db.commit()
    await db.refresh(user)

    await send_confirmation_email(to=user.email, token=token)
    return RegisterOut(user=UserOut.model_validate(user))


@router.post("/login", response_model=TokenPair)
async def login(payload: LoginIn, db: AsyncSession = Depends(get_db)):
    email = payload.email.lower().strip()
    user = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    return await _issue_tokens(db, user)


@router.post("/refresh", response_model=TokenPair)
async def refresh(payload: RefreshIn, db: AsyncSession = Depends(get_db)):
    token_hash = hash_refresh_token(payload.refresh_token)
    rt = (await db.execute(select(RefreshToken).where(RefreshToken.token_hash == token_hash))).scalar_one_or_none()
    if rt is None or rt.revoked or rt.expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")

    rt.revoked = True
    await db.flush()
    user = await db.get(User, rt.user_id)
    return await _issue_tokens(db, user)


@router.post("/logout", response_model=MessageOut)
async def logout(payload: RefreshIn, db: AsyncSession = Depends(get_db)):
    token_hash = hash_refresh_token(payload.refresh_token)
    await db.execute(update(RefreshToken).where(RefreshToken.token_hash == token_hash).values(revoked=True))
    await db.commit()
    return MessageOut(message="Logged out")


@router.post("/logout-all", response_model=MessageOut)
async def logout_all(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await db.execute(update(RefreshToken).where(RefreshToken.user_id == user.id).values(revoked=True))
    await db.commit()
    return MessageOut(message="Logged out from all devices")


@router.get("/confirm-email", response_model=MessageOut)
async def confirm_email(token: str = Query(...), db: AsyncSession = Depends(get_db)):
    ct = (await db.execute(select(EmailConfirmToken).where(EmailConfirmToken.token == token))).scalar_one_or_none()
    if ct is None or ct.used or ct.expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired token")

    ct.used = True
    user = await db.get(User, ct.user_id)
    user.email_confirmed = True
    await db.commit()
    return MessageOut(message="Email confirmed")


@router.post("/resend-confirmation", response_model=MessageOut)
async def resend_confirmation(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if user.email_confirmed:
        return MessageOut(message="Email already confirmed")
    token = generate_email_confirm_token()
    expires = datetime.now(timezone.utc) + timedelta(hours=settings.email_confirm_token_expire_hours)
    db.add(EmailConfirmToken(user_id=user.id, token=token, expires_at=expires))
    await db.commit()
    await send_confirmation_email(to=user.email, token=token)
    return MessageOut(message="Confirmation email sent")


@router.post("/forgot-password", response_model=MessageOut)
async def forgot_password(payload: ForgotPasswordIn, db: AsyncSession = Depends(get_db)):
    email = payload.email.lower().strip()
    user = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()

    if user is not None:
        code = f"{secrets.randbelow(1_000_000):06d}"
        expires = datetime.now(timezone.utc) + timedelta(
            minutes=settings.password_reset_code_expire_minutes
        )
        db.add(PasswordResetToken(user_id=user.id, code=code, expires_at=expires))
        await db.commit()
        await send_password_reset_email(to=user.email, code=code)

    # Не раскрываем, зарегистрирована ли почта.
    return MessageOut(message="Если почта зарегистрирована, код отправлен")


@router.post("/reset-password", response_model=MessageOut)
async def reset_password(payload: ResetPasswordIn, db: AsyncSession = Depends(get_db)):
    email = payload.email.lower().strip()
    user = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired code")

    token = (
        await db.execute(
            select(PasswordResetToken)
            .where(
                PasswordResetToken.user_id == user.id,
                PasswordResetToken.code == payload.code,
                PasswordResetToken.used.is_(False),
            )
            .order_by(PasswordResetToken.created_at.desc())
        )
    ).scalars().first()

    if token is None or token.expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired code")

    token.used = True
    user.password_hash = hash_password(payload.new_password)
    await db.execute(
        update(RefreshToken).where(RefreshToken.user_id == user.id).values(revoked=True)
    )
    await db.commit()
    return MessageOut(message="Password updated")


@router.post("/change-password", response_model=MessageOut)
async def change_password(
    payload: ChangePasswordIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect"
        )

    user.password_hash = hash_password(payload.new_password)
    await db.execute(
        update(RefreshToken).where(RefreshToken.user_id == user.id).values(revoked=True)
    )
    await db.commit()
    return MessageOut(message="Password updated")