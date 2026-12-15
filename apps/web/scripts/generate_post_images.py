"""
Генератор картинок для ленты (дизайн-прототип spaceHack).

Лента по ТЗ — текст + ОДНО фото. Чтобы демо не зависело от внешних
фотостоков, картинки рисуются процедурно в той же плоской космической
стилистике: туманность, планета с кольцами, звёзды.

Запуск:
  python3 apps/web/scripts/generate_post_images.py

Результат: apps/web/public/media/posts/post-1..3.jpg (1200×800).
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))

from generate_intro_video import render_frame  # noqa: E402  (нужен sys.path выше)

OUT = Path(__file__).resolve().parent.parent / 'public' / 'media' / 'posts'

SHOTS = [
    ('post-1', 0.18, 11, False),
    ('post-2', 0.46, 29, True),   # зеркалим композицию, чтобы лента не выглядела копипастой
    ('post-3', 0.74, 47, False),
]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)

    for name, t, seed, mirrored in SHOTS:
        frame = render_frame(1200, 800, t, seed=seed, variant='tablet-landscape')
        if mirrored:
            from PIL import ImageOps

            frame = ImageOps.mirror(frame)
        path = OUT / f'{name}.jpg'
        frame.convert('RGB').save(path, quality=86, optimize=True, progressive=True)
        print(f'[posts] {path.name} — {path.stat().st_size // 1024} КБ')


if __name__ == '__main__':
    main()
