import asyncio
import logging
from email.message import EmailMessage
from html import escape

import aiosmtplib

from app.config import settings

log = logging.getLogger(__name__)


class EmailDeliveryError(RuntimeError):
    """Письмо не отправлено: SMTP не настроен, недоступен или отверг сообщение."""


def _smtp_is_configured() -> bool:
    return bool(settings.smtp_host and settings.smtp_user and settings.smtp_password)


def _layout(title: str, body: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="ru">
  <body style="margin:0;padding:0;background:#070b18;">
    <div style="padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#e8ecff;">
      <div style="max-width:520px;margin:0 auto;background:#101832;border:1px solid #2a3a63;border-radius:16px;padding:32px;">
        <p style="margin:0 0 8px;font-size:12px;letter-spacing:3px;color:#7dd3fc;">SPACEHACK</p>
        <h1 style="margin:0 0 20px;font-size:24px;line-height:1.3;color:#ffffff;">{escape(title)}</h1>
        {body}
        <p style="margin:28px 0 0;font-size:12px;line-height:1.6;color:#8fa3c8;">
          Если вы не запрашивали это письмо, просто проигнорируйте его.
        </p>
      </div>
    </div>
  </body>
</html>"""


async def send_email(to: str, subject: str, html: str, text: str | None = None) -> None:
    msg = EmailMessage()
    msg["From"] = settings.smtp_from
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(text or "Для чтения письма нужен клиент с поддержкой HTML.")
    msg.add_alternative(html, subtype="html")

    if settings.smtp_dry_run:
        log.warning(
            "SMTP_DRY_RUN включён, письмо не отправлено -> to=%s subject=%s\n%s",
            to,
            subject,
            text or html,
        )
        return

    if not _smtp_is_configured():
        raise EmailDeliveryError(
            "SMTP не настроен: задайте SMTP_HOST, SMTP_USER и SMTP_PASSWORD в .env"
        )

    attempts = max(1, settings.smtp_max_retries)
    # 465 — implicit TLS (SMTPS), 587 — STARTTLS.
    use_tls = settings.smtp_port == 465
    start_tls = settings.smtp_tls and not use_tls
    last_error: Exception | None = None
    for attempt in range(1, attempts + 1):
        try:
            await aiosmtplib.send(
                msg,
                hostname=settings.smtp_host,
                port=settings.smtp_port,
                username=settings.smtp_user,
                password=settings.smtp_password,
                use_tls=use_tls,
                start_tls=start_tls,
                timeout=settings.smtp_timeout_seconds,
            )
            log.info("Письмо отправлено to=%s subject=%s (попытка %s)", to, subject, attempt)
            return
        except (aiosmtplib.SMTPException, OSError, asyncio.TimeoutError) as exc:
            last_error = exc
            log.warning("SMTP попытка %s/%s не удалась: %s", attempt, attempts, exc)
            if attempt < attempts:
                await asyncio.sleep(min(2 ** (attempt - 1), 5))

    raise EmailDeliveryError(f"Не удалось отправить письмо на {to}: {last_error}") from last_error


async def send_confirmation_email(to: str, code: str, token: str) -> None:
    url = f"{settings.frontend_email_confirm_url}?token={token}"
    minutes = settings.email_confirm_code_expire_minutes
    hours = settings.email_confirm_token_expire_hours
    subject = "SpaceHack: код подтверждения почты"

    body = f"""
        <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
          Здравствуйте! Вы регистрируетесь на SpaceHack. Введите этот код в приложении:
        </p>
        <p style="margin:20px 0;padding:16px;background:#070b18;border:1px dashed #3b82f6;border-radius:12px;
                  font-size:36px;font-weight:700;letter-spacing:10px;text-align:center;color:#7dd3fc;">
          {escape(code)}
        </p>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;">
          Код действует <strong>{minutes} мин.</strong>
        </p>
        <p style="margin:0 0 8px;font-size:14px;line-height:1.6;">
          Или подтвердите почту по ссылке:
        </p>
        <p style="margin:0 0 8px;">
          <a href="{escape(url)}" style="color:#7dd3fc;word-break:break-all;">{escape(url)}</a>
        </p>
        <p style="margin:0;font-size:13px;line-height:1.6;color:#8fa3c8;">
          Ссылка действует {hours} ч.
        </p>
    """
    text = (
        "SpaceHack: подтверждение почты\n\n"
        f"Код: {code}\n"
        f"Код действует {minutes} мин.\n\n"
        f"Ссылка для подтверждения: {url}\n"
        f"Ссылка действует {hours} ч."
    )
    await send_email(to=to, subject=subject, html=_layout("Подтверждение почты", body), text=text)


async def send_password_reset_email(to: str, code: str) -> None:
    subject = "SpaceHack: код восстановления пароля"
    minutes = settings.password_reset_code_expire_minutes

    body = f"""
        <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">
          Здравствуйте! Мы получили запрос на сброс пароля в SpaceHack.
        </p>
        <p style="margin:20px 0;padding:16px;background:#070b18;border:1px dashed #3b82f6;border-radius:12px;
                  font-size:36px;font-weight:700;letter-spacing:10px;text-align:center;color:#7dd3fc;">
          {escape(code)}
        </p>
        <p style="margin:0;font-size:14px;line-height:1.6;">
          Код действует <strong>{minutes} мин.</strong> Введите его на странице восстановления пароля.
        </p>
    """
    text = (
        "SpaceHack: восстановление пароля\n\n"
        f"Код: {code}\n"
        f"Код действует {minutes} мин."
    )
    await send_email(to=to, subject=subject, html=_layout("Восстановление пароля", body), text=text)
