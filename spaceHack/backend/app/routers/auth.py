import logging
import secrets
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from time import monotonic

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import EmailStr
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.deps import get_current_user, get_optional_user
from app.models.password_reset import PasswordResetToken
from app.models.user import EmailConfirmToken, RefreshToken, User
from app.schemas.auth import (
    ChangePasswordIn,
    ConfirmEmailIn,
    ForgotPasswordIn,
    LoginIn,
    MessageOut,
    RefreshIn,
    RegisterIn,
    RegisterOut,
    ResendConfirmationIn,
    ResetPasswordIn,
    TokenPair,
    UserOut,
)
from app.security import (
    create_access_token,
    generate_email_confirm_token,
    generate_refresh_token,
    generate_six_digit_code,
    hash_password,
    hash_refresh_token,
    verify_password,
)
from app.services.email import (
    EmailDeliveryError,
    send_confirmation_email,
    send_password_reset_email,
)

log = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["auth"])

# Защита от перебора 6-значных кодов: не более 10 неудачных попыток за 10 минут с одного IP.
_CODE_ATTEMPT_WINDOW_SECONDS = 600
_CODE_ATTEMPT_LIMIT = 10
_code_attempts: dict[str, deque[float]] = defaultdict(deque)


def _code_attempts_for(key: str, now: float) -> deque[float]:
    attempts = _code_attempts[key]
    while attempts and now - attempts[0] > _CODE_ATTEMPT_WINDOW_SECONDS:
        attempts.popleft()
    return attempts


def _assert_code_attempts_left(key: str) -> None:
    now = monotonic()
    attempts = _code_attempts_for(key, now)
    if len(attempts) >= _CODE_ATTEMPT_LIMIT:
        retry_after = int(_CODE_ATTEMPT_WINDOW_SECONDS - (now - attempts[0])) + 1
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Слишком много попыток подтверждения. Попробуйте позже.",
            headers={"Retry-After": str(retry_after)},
        )


def _register_code_attempt(key: str) -> None:
    now = monotonic()
    _code_attempts_for(key, now).append(now)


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


async def _new_unique_email_code(db: AsyncSession, now: datetime) -> str:
    """Код должен быть уникальным среди активных, иначе подтверждение по коду неоднозначно."""
    for _ in range(20):
        code = generate_six_digit_code()
        existing = (
            await db.execute(
                select(EmailConfirmToken.id)
                .where(
                    EmailConfirmToken.code == code,
                    EmailConfirmToken.used.is_(False),
                    EmailConfirmToken.code_expires_at.is_not(None),
                    EmailConfirmToken.code_expires_at > now,
                )
                .limit(1)
            )
        ).scalar_one_or_none()
        if existing is None:
            return code

    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Не удалось сгенерировать код подтверждения. Попробуйте ещё раз.",
    )


async def _issue_email_confirmation(db: AsyncSession, user: User) -> tuple[str, str]:
    """Создаёт новый 6-значный код и ссылку, гася предыдущие неиспользованные."""
    now = datetime.now(timezone.utc)
    await db.execute(
        update(EmailConfirmToken)
        .where(EmailConfirmToken.user_id == user.id, EmailConfirmToken.used.is_(False))
        .values(used=True)
    )

    code = await _new_unique_email_code(db, now)
    token = generate_email_confirm_token()
    token_expires = now + timedelta(hours=settings.email_confirm_token_expire_hours)
    code_expires = now + timedelta(minutes=settings.email_confirm_code_expire_minutes)

    db.add(
        EmailConfirmToken(
            user_id=user.id,
            token=token,
            code=code,
            expires_at=token_expires,
            code_expires_at=code_expires,
        )
    )
    await db.flush()
    return code, token


async def _complete_email_confirmation(
    db: AsyncSession, confirmation: EmailConfirmToken
) -> MessageOut:
    user = await db.get(User, confirmation.user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired code"
        )

    if user.email_confirmed:
        confirmation.used = True
        await db.commit()
        return MessageOut(message="Email already confirmed")

    confirmation.used = True
    user.email_confirmed = True
    await db.commit()
    return MessageOut(message="Email confirmed")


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

    code, token = await _issue_email_confirmation(db, user)
    try:
        await send_confirmation_email(to=user.email, code=code, token=token)
    except EmailDeliveryError as exc:
        await db.rollback()
        log.error("Не удалось отправить письмо подтверждения на %s: %s", email, exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Не удалось отправить письмо с кодом подтверждения. Попробуйте позже.",
        ) from exc

    await db.commit()
    await db.refresh(user)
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


@router.post("/confirm-email", response_model=MessageOut)
async def confirm_email_by_code(payload: ConfirmEmailIn, db: AsyncSession = Depends(get_db)):
    """Подтверждение почты 6-значным кодом из письма."""
    email = payload.email.lower().strip()
    user = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired code")
    if user.email_confirmed:
        return MessageOut(message="Email already confirmed")

    confirmation = (
        await db.execute(
            select(EmailConfirmToken)
            .where(
                EmailConfirmToken.user_id == user.id,
                EmailConfirmToken.used.is_(False),
                EmailConfirmToken.code.is_not(None),
            )
            .order_by(EmailConfirmToken.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    now = datetime.now(timezone.utc)
    if (
        confirmation is None
        or confirmation.code_expires_at is None
        or confirmation.code_expires_at < now
    ):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired code")
    if confirmation.attempts >= settings.email_confirm_max_attempts:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Слишком много попыток. Запросите новый код.",
        )

    if not secrets.compare_digest(confirmation.code or "", payload.code):
        confirmation.attempts += 1
        await db.commit()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired code")

    confirmation.used = True
    user.email_confirmed = True
    await db.commit()
    return MessageOut(message="Email confirmed")


@router.get("/confirm-email", response_model=MessageOut)
async def confirm_email(
    request: Request,
    token: str | None = Query(default=None, min_length=4, max_length=128),
    code: str | None = Query(default=None, min_length=6, max_length=6),
    email: EmailStr | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    """Подтверждение почты кодом из письма или ссылкой.

    Поддерживаются контракты фронтенда:
    * `?token=123456` — 6-значный код (так его отправляет текущий клиент);
    * `?code=123456&email=...` — код с явной почтой;
    * `?token=<длинный токен>` — ссылка из письма.
    """
    value = (code or token or "").strip()
    if not value:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Укажите token или code",
        )

    now = datetime.now(timezone.utc)

    # Ссылка из письма: длинный токен (не 6 цифр).
    if not (len(value) == 6 and value.isdigit()):
        confirmation = (
            await db.execute(select(EmailConfirmToken).where(EmailConfirmToken.token == value))
        ).scalar_one_or_none()
        if confirmation is None or confirmation.used or confirmation.expires_at < now:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired token",
            )
        return await _complete_email_confirmation(db, confirmation)

    # 6-значный код: ограничиваем перебор по IP.
    client_key = request.client.host if request.client else "unknown"
    _assert_code_attempts_left(client_key)

    confirmation: EmailConfirmToken | None = None

    if email is not None:
        user = (
            await db.execute(select(User).where(User.email == email.lower().strip()))
        ).scalar_one_or_none()
        if user is not None and user.email_confirmed:
            return MessageOut(message="Email already confirmed")
        if user is not None:
            confirmation = (
                await db.execute(
                    select(EmailConfirmToken)
                    .where(
                        EmailConfirmToken.user_id == user.id,
                        EmailConfirmToken.used.is_(False),
                        EmailConfirmToken.code.is_not(None),
                    )
                    .order_by(EmailConfirmToken.created_at.desc())
                    .limit(1)
                )
            ).scalar_one_or_none()
    else:
        matches = (
            await db.execute(
                select(EmailConfirmToken)
                .where(
                    EmailConfirmToken.code == value,
                    EmailConfirmToken.used.is_(False),
                    EmailConfirmToken.code.is_not(None),
                    EmailConfirmToken.code_expires_at.is_not(None),
                    EmailConfirmToken.code_expires_at > now,
                )
                .order_by(EmailConfirmToken.created_at.desc())
                .limit(2)
            )
        ).scalars().all()
        if len(matches) > 1:
            _register_code_attempt(client_key)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Код совпал у нескольких аккаунтов. Укажите email.",
            )
        confirmation = matches[0] if matches else None

    if (
        confirmation is None
        or confirmation.code_expires_at is None
        or confirmation.code_expires_at < now
    ):
        _register_code_attempt(client_key)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired code",
        )
    if confirmation.attempts >= settings.email_confirm_max_attempts:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Слишком много попыток. Запросите новый код.",
        )
    if not secrets.compare_digest(confirmation.code or "", value):
        confirmation.attempts += 1
        await db.commit()
        _register_code_attempt(client_key)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired code",
        )

    _code_attempts.pop(client_key, None)
    return await _complete_email_confirmation(db, confirmation)


@router.post("/resend-confirmation", response_model=MessageOut)
async def resend_confirmation(
    payload: ResendConfirmationIn | None = None,
    user: User | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    authenticated = user is not None
    generic_message = MessageOut(message="Если почта зарегистрирована, код отправлен повторно")

    if user is None:
        if payload is None or payload.email is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Укажите email в теле запроса или войдите в аккаунт",
            )
        email = payload.email.lower().strip()
        user = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
        if user is None:
            return generic_message

    if user.email_confirmed:
        return MessageOut(message="Email already confirmed")

    now = datetime.now(timezone.utc)
    latest = (
        await db.execute(
            select(EmailConfirmToken)
            .where(EmailConfirmToken.user_id == user.id, EmailConfirmToken.used.is_(False))
            .order_by(EmailConfirmToken.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()
    if latest is not None:
        wait = settings.email_confirm_resend_cooldown_seconds - (now - latest.created_at).total_seconds()
        if wait > 0:
            retry_after = int(wait) + 1
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Повторно отправить код можно через {retry_after} с",
                headers={"Retry-After": str(retry_after)},
            )

    code, token = await _issue_email_confirmation(db, user)
    try:
        await send_confirmation_email(to=user.email, code=code, token=token)
    except EmailDeliveryError as exc:
        await db.rollback()
        log.error("Не удалось отправить письмо подтверждения: %s", exc)
        if not authenticated:
            return generic_message
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Не удалось отправить письмо с кодом подтверждения. Попробуйте позже.",
        ) from exc

    await db.commit()
    return MessageOut(message="Confirmation email sent")


@router.post("/forgot-password", response_model=MessageOut)
async def forgot_password(payload: ForgotPasswordIn, db: AsyncSession = Depends(get_db)):
    email = payload.email.lower().strip()
    user = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()

    if user is not None:
        code = generate_six_digit_code()
        expires = datetime.now(timezone.utc) + timedelta(
            minutes=settings.password_reset_code_expire_minutes
        )
        await db.execute(
            update(PasswordResetToken)
            .where(PasswordResetToken.user_id == user.id, PasswordResetToken.used.is_(False))
            .values(used=True)
        )
        db.add(PasswordResetToken(user_id=user.id, code=code, expires_at=expires))
        await db.flush()
        try:
            await send_password_reset_email(to=email, code=code)
        except EmailDeliveryError as exc:
            await db.rollback()
            log.error("Не удалось отправить код сброса пароля на %s: %s", email, exc)
        else:
            await db.commit()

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
                PasswordResetToken.used.is_(False),
            )
            .order_by(PasswordResetToken.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    now = datetime.now(timezone.utc)
    if token is None or token.expires_at < now:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired code")
    if token.attempts >= settings.password_reset_max_attempts:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Слишком много попыток. Запросите новый код.",
        )
    if not secrets.compare_digest(token.code, payload.code):
        token.attempts += 1
        await db.commit()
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