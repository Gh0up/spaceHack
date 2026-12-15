"""Генерация карточек-воспоминаний (JPEG 1080×1350) средствами Pillow."""

import os
import random
from functools import lru_cache
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

CARD_WIDTH = 1080
CARD_HEIGHT = 1350
CARD_TEMPLATES = ("cosmic", "retro", "minimal")

_BOLD_FONT_CANDIDATES = (
    "C:/Windows/Fonts/arialbd.ttf",
    "C:/Windows/Fonts/segoeuib.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
)
_REGULAR_FONT_CANDIDATES = (
    "C:/Windows/Fonts/arial.ttf",
    "C:/Windows/Fonts/segoeui.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    "/System/Library/Fonts/Supplemental/Arial.ttf",
)


@lru_cache(maxsize=64)
def _load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    env_key = "CARD_FONT_BOLD" if bold else "CARD_FONT_REGULAR"
    candidates = []
    custom = os.getenv(env_key)
    if custom:
        candidates.append(custom)
    candidates.extend(_BOLD_FONT_CANDIDATES if bold else _REGULAR_FONT_CANDIDATES)

    for candidate in candidates:
        try:
            path = Path(candidate)
            if path.is_file():
                return ImageFont.truetype(str(path), size)
        except (OSError, ValueError):
            continue

    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def _line_height(draw: ImageDraw.ImageDraw, font: ImageFont.ImageFont) -> int:
    bbox = draw.textbbox((0, 0), "Ay", font=font)
    height = bbox[3] - bbox[1]
    return int(height * 1.25) if height > 0 else int(getattr(font, "size", 32) * 1.25)


def _vertical_gradient(
    size: tuple[int, int], top: tuple[int, int, int], bottom: tuple[int, int, int]
) -> Image.Image:
    width, height = size
    strip = Image.new("RGB", (1, height))
    pixels = strip.load()
    for y in range(height):
        ratio = y / max(1, height - 1)
        pixels[0, y] = tuple(round(top[i] + (bottom[i] - top[i]) * ratio) for i in range(3))
    return strip.resize((width, height))


def _wrap(
    draw: ImageDraw.ImageDraw,
    text: str,
    font: ImageFont.ImageFont,
    max_width: int,
    max_lines: int,
) -> list[str]:
    words = " ".join((text or "").split()).split(" ")
    words = [word for word in words if word]
    if not words:
        return []

    lines: list[str] = []
    current = ""
    consumed = 0
    for index, word in enumerate(words):
        candidate = f"{current} {word}".strip()
        if draw.textlength(candidate, font=font) <= max_width or not current:
            current = candidate
            consumed = index + 1
        else:
            lines.append(current)
            current = word
            consumed = index + 1
            if len(lines) == max_lines:
                break

    if current and len(lines) < max_lines:
        lines.append(current)

    if consumed < len(words) and lines:
        suffix = "…"
        last = lines[-1]
        while last and draw.textlength(last + suffix, font=font) > max_width:
            last = last[:-1]
        lines[-1] = last + suffix

    return lines[:max_lines]


def _draw_center(
    draw: ImageDraw.ImageDraw,
    text: str,
    y: int,
    font: ImageFont.ImageFont,
    fill: tuple[int, int, int],
) -> int:
    width = draw.textlength(text, font=font)
    draw.text(((CARD_WIDTH - width) / 2, y), text, font=font, fill=fill)
    return y + _line_height(draw, font)


def _draw_left(
    draw: ImageDraw.ImageDraw,
    text: str,
    x: int,
    y: int,
    font: ImageFont.ImageFont,
    fill: tuple[int, int, int],
) -> int:
    draw.text((x, y), text, font=font, fill=fill)
    return y + _line_height(draw, font)


def _cosmic_base() -> Image.Image:
    image = _vertical_gradient((CARD_WIDTH, CARD_HEIGHT), (11, 11, 26), (33, 20, 72)).convert("RGBA")
    overlay = Image.new("RGBA", (CARD_WIDTH, CARD_HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    rng = random.Random(2026)
    for _ in range(110):
        x = rng.randint(0, CARD_WIDTH)
        y = rng.randint(0, CARD_HEIGHT)
        radius = rng.choice((1, 1, 2, 2, 3))
        alpha = rng.randint(70, 210)
        draw.ellipse((x, y, x + radius, y + radius), fill=(220, 230, 255, alpha))

    for inset, color in (
        (90, (123, 92, 255, 150)),
        (190, (92, 160, 255, 110)),
        (300, (155, 138, 255, 80)),
    ):
        draw.ellipse(
            (inset, 120 + inset // 2, CARD_WIDTH - inset, CARD_HEIGHT - 420 - inset // 2),
            outline=color,
            width=3,
        )

    draw.ellipse((CARD_WIDTH - 330, 90, CARD_WIDTH - 90, 330), fill=(123, 92, 255, 45))
    draw.ellipse((CARD_WIDTH - 270, 150, CARD_WIDTH - 150, 270), fill=(92, 160, 255, 70))
    return Image.alpha_composite(image, overlay)


def _retro_base() -> Image.Image:
    image = _vertical_gradient((CARD_WIDTH, CARD_HEIGHT), (255, 126, 95), (254, 180, 123)).convert("RGBA")
    overlay = Image.new("RGBA", (CARD_WIDTH, CARD_HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    draw.ellipse((CARD_WIDTH / 2 - 250, 160, CARD_WIDTH / 2 + 250, 660), fill=(255, 232, 170, 150))
    for index in range(8):
        top = 700 + index * 46
        draw.rectangle((0, top, CARD_WIDTH, top + 22), fill=(68, 25, 74, 55))
    for index in range(16):
        x = -200 + index * 90
        draw.line((CARD_WIDTH / 2, 410, x, CARD_HEIGHT), fill=(255, 230, 190, 60), width=4)
    return Image.alpha_composite(image, overlay)


def _minimal_base() -> Image.Image:
    image = Image.new("RGBA", (CARD_WIDTH, CARD_HEIGHT), (244, 241, 234, 255))
    overlay = Image.new("RGBA", (CARD_WIDTH, CARD_HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    draw.rectangle((48, 48, CARD_WIDTH - 48, CARD_HEIGHT - 48), outline=(28, 28, 34, 60), width=2)
    draw.rectangle((80, 780, 116, 794), fill=(190, 72, 72, 220))
    draw.ellipse((CARD_WIDTH - 190, 80, CARD_WIDTH - 90, 180), outline=(190, 72, 72, 120), width=3)
    return Image.alpha_composite(image, overlay)


def _render_cosmic(image: Image.Image, title: str, subtitle: str | None) -> None:
    draw = ImageDraw.Draw(image)
    title_font = _load_font(92, bold=True)
    subtitle_font = _load_font(42)
    footer_font = _load_font(28)

    y = 780
    for line in _wrap(draw, title, title_font, 900, 3):
        y = _draw_center(draw, line, y, title_font, (242, 242, 255))

    if subtitle:
        y += 26
        for line in _wrap(draw, subtitle, subtitle_font, 860, 4):
            y = _draw_center(draw, line, y, subtitle_font, (201, 194, 255))

    footer = "spaceHack · карточка воспоминания"
    width = draw.textlength(footer, font=footer_font)
    draw.text(((CARD_WIDTH - width) / 2, CARD_HEIGHT - 110), footer, font=footer_font, fill=(150, 160, 205))


def _render_retro(image: Image.Image, title: str, subtitle: str | None) -> None:
    draw = ImageDraw.Draw(image)
    title_font = _load_font(96, bold=True)
    subtitle_font = _load_font(42)
    footer_font = _load_font(28)

    y = 860
    for line in _wrap(draw, title, title_font, 900, 3):
        y = _draw_center(draw, line, y, title_font, (43, 18, 54))

    if subtitle:
        y += 22
        for line in _wrap(draw, subtitle, subtitle_font, 860, 4):
            y = _draw_center(draw, line, y, subtitle_font, (70, 34, 64))

    footer = "spaceHack · ретро"
    width = draw.textlength(footer, font=footer_font)
    draw.text(((CARD_WIDTH - width) / 2, CARD_HEIGHT - 110), footer, font=footer_font, fill=(70, 34, 64))


def _render_minimal(image: Image.Image, title: str, subtitle: str | None) -> None:
    draw = ImageDraw.Draw(image)
    title_font = _load_font(88, bold=True)
    subtitle_font = _load_font(38)
    footer_font = _load_font(26)

    y = 860
    for line in _wrap(draw, title, title_font, 860, 3):
        y = _draw_left(draw, line, 110, y, title_font, (26, 26, 32))

    if subtitle:
        y += 24
        for line in _wrap(draw, subtitle, subtitle_font, 820, 4):
            y = _draw_left(draw, line, 110, y, subtitle_font, (104, 100, 96))

    _draw_left(draw, "spaceHack", 110, CARD_HEIGHT - 120, footer_font, (120, 116, 110))


def generate_card_image(title: str, subtitle: str | None, template: str) -> bytes:
    if template not in CARD_TEMPLATES:
        raise ValueError(f"Unknown card template: {template}")

    if template == "cosmic":
        image = _cosmic_base()
    elif template == "retro":
        image = _retro_base()
    else:
        image = _minimal_base()

    renderer = {
        "cosmic": _render_cosmic,
        "retro": _render_retro,
        "minimal": _render_minimal,
    }[template]
    renderer(image, title, subtitle)

    buffer = BytesIO()
    image.convert("RGB").save(buffer, format="JPEG", quality=90, optimize=True, progressive=True)
    return buffer.getvalue()



