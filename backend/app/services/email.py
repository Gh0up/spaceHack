import logging
from email.message import EmailMessage

import aiosmtplib

from app.config import settings

log = logging.getLogger(__name__)


async def send_email(to: str, subject: str, html: str, text: str | None = None) -> None:
    msg = EmailMessage()
    msg["From"] = settings.smtp_from
    msg["To"] = to
    msg["Subject"] = subject
    if text:
        msg.set_content(text)
    msg.add_alternative(html, subtype="html")

    if settings.smtp_dry_run or not settings.smtp_host:
        print(f"SMTP DRY RUN -> to={to} subject={subject}\n{html}")
        return

    await aiosmtplib.send(
        msg,
        hostname=settings.smtp_host,
        port=settings.smtp_port,
        username=settings.smtp_user or None,
        password=settings.smtp_password or None,
        start_tls=settings.smtp_tls,
    )


async def send_confirmation_email(to: str, token: str) -> None:
    url = f"{settings.frontend_email_confirm_url}?token={token}"
    subject = "Подтвердите email"
    html = f"""
    <p>Здравствуйте!</p>
    <p>Подтвердите свой email по ссылке:</p>
    <p><a href="{url}">{url}</a></p>
    <p>Ссылка действует {settings.email_confirm_token_expire_hours} ч.</p>
    """
    await send_email(to=to, subject=subject, html=html, text=f"Confirm: {url}")


async def send_password_reset_email(to: str, code: str) -> None:
    subject = "Код восстановления пароля"
    html = f"""
    <p>Здравствуйте!</p>
    <p>Код для сброса пароля: <strong>{code}</strong></p>
    <p>Код действует {settings.password_reset_code_expire_minutes} мин.</p>
    <p>Если вы не запрашивали сброс, просто проигнорируйте письмо.</p>
    """
    await send_email(to=to, subject=subject, html=html, text=f"Password reset code: {code}")