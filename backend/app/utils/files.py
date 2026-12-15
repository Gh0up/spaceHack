from app.services.storage import ALLOWED_IMAGE_TYPES, MAX_AVATAR_SIZE


def is_allowed_image(content_type: str) -> bool:
    return content_type in ALLOWED_IMAGE_TYPES


def is_size_ok(size: int, limit: int = MAX_AVATAR_SIZE) -> bool:
    return size <= limit