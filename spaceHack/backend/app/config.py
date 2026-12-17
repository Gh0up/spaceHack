from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Lean MVP API"
    debug: bool = True
    api_v1_prefix: str = "/api/v1"

    database_url: str

    jwt_secret: str
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 30

    upload_dir: str = "./uploads"
    upload_url_prefix: str = "/uploads"

    # SMTP: по умолчанию Gmail (587 + STARTTLS). Логин/пароль — в .env.
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = "SpaceHack <spacehackregister@gmail.com>"
    smtp_tls: bool = True
    smtp_dry_run: bool = False
    smtp_timeout_seconds: int = 30
    smtp_max_retries: int = 3

    email_confirm_token_expire_hours: int = 24
    email_confirm_code_expire_minutes: int = 15
    email_confirm_max_attempts: int = 5
    email_confirm_resend_cooldown_seconds: int = 60
    password_reset_code_expire_minutes: int = 15
    password_reset_max_attempts: int = 5
    frontend_email_confirm_url: str = "http://localhost:5173/confirm-email"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()