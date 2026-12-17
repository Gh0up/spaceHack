from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    username: str = Field(min_length=3, max_length=50, pattern=r"^[a-zA-Z0-9_]+$")
    display_name: str | None = Field(default=None, max_length=100)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int


class RefreshIn(BaseModel):
    refresh_token: str


class ConfirmEmailIn(BaseModel):
    """Подтверждение почты 6-значным кодом из письма."""

    email: EmailStr
    code: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")


class ResendConfirmationIn(BaseModel):
    """Повторная отправка кода: email нужен, если пользователь не авторизован."""

    email: EmailStr | None = None


class ForgotPasswordIn(BaseModel):
    email: EmailStr


class ResetPasswordIn(BaseModel):
    email: EmailStr
    code: str = Field(min_length=6, max_length=6)
    new_password: str = Field(min_length=8, max_length=128)


class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


class UserOut(BaseModel):
    id: UUID
    email: EmailStr
    username: str
    display_name: str | None
    bio: str | None
    avatar_url: str | None
    email_confirmed: bool

    model_config = {"from_attributes": True}


class RegisterOut(BaseModel):
    user: UserOut
    message: str = "Registered. Confirmation code sent."


class MessageOut(BaseModel):
    message: str