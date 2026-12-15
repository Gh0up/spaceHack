import uuid
from pathlib import Path

from app.config import settings

ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
MAX_AVATAR_SIZE = 5 * 1024 * 1024  # 5 MB


def save_avatar(file_bytes: bytes, content_type: str) -> str:
    ext = ALLOWED_IMAGE_TYPES[content_type]
    avatars_dir = Path(settings.upload_dir) / "avatars"
    avatars_dir.mkdir(parents=True, exist_ok=True)
    name = f"{uuid.uuid4().hex}{ext}"
    path = avatars_dir / name
    path.write_bytes(file_bytes)
    return f"{settings.upload_url_prefix}/avatars/{name}"

def save_post_image(file_bytes: bytes, content_type: str) -> str:
    ext = ALLOWED_IMAGE_TYPES[content_type]
    posts_dir = Path(settings.upload_dir) / "posts"
    posts_dir.mkdir(parents=True, exist_ok=True)
    name = f"{uuid.uuid4().hex}{ext}"
    path = posts_dir / name
    path.write_bytes(file_bytes)
    return f"{settings.upload_url_prefix}/posts/{name}"


def save_card_image(file_bytes: bytes, content_type: str = "image/jpeg") -> str:
    ext = ALLOWED_IMAGE_TYPES.get(content_type, ".jpg")
    cards_dir = Path(settings.upload_dir) / "cards"
    cards_dir.mkdir(parents=True, exist_ok=True)
    name = f"{uuid.uuid4().hex}{ext}"
    path = cards_dir / name
    path.write_bytes(file_bytes)
    return f"{settings.upload_url_prefix}/cards/{name}"