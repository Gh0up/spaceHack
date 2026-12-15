"""
Генератор фоновой анимации входа (дизайн-прототип spaceHack).

Зачем: анимация входа должна быть ГОТОВЫМ ВИДЕО, а не рендериться в браузере,
чтобы не грузить слабые телефоны. Скрипт заранее готовит наборы под разные
пропорции экрана (вытянутый телефон 21:9, телефон, широкий телефон/фолд,
планшет, десктоп), а также обратную версию каждого ролика. Обратная версия нужна, потому что браузеры
не умеют воспроизводить видео с отрицательной скоростью — поэтому мы
заранее рендерим «обратный» файл и переключаемся между ними (пинг-понг).

Что делает скрипт:
  1. Рисует flat-иллюстрацию космоса (туманность, звёзды, планета с кольцами,
     волны) в стилистике макета: фиолетовый / синий / голубой, без фотореализма.
  2. Делает бесшовный цикл 6 секунд / 24 fps.
  3. Кодирует H.264 mp4 (fwd + rev) и постер jpg в apps/web/public/media/intro.

Запуск:
  python3 apps/web/scripts/generate_intro_video.py            # всё
  python3 apps/web/scripts/generate_intro_video.py --only phone
  python3 apps/web/scripts/generate_intro_video.py --preview  # 1 кадр для проверки

Требования: python3, numpy, pillow, ffmpeg.
"""

from __future__ import annotations

import argparse
import math
import shutil
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

FPS = 24
DURATION = 6.0

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "public" / "media" / "intro"

# Пропорции под реальные устройства. Ключи должны совпадать с
# apps/web/src/config/introMedia.ts
VARIANTS: dict[str, tuple[int, int]] = {
    "phone-tall": (720, 1680),      # 9:21 — вытянутые телефоны вроде Sony Xperia
    "phone": (720, 1560),           # 9:19.5 — обычные телефоны (iPhone и подобные)
    "phone-wide": (900, 1440),      # 5:8 — фолды в сложенном виде, крупные телефоны
    "fold": (1024, 1280),           # 4:5 — развёрнутый фолд, планшет-портрет
    "tablet-landscape": (1280, 960),  # 4:3 — планшет в альбомной ориентации
    "desktop": (1600, 900),         # 16:9 — веб-версия
}

SS = 1.25  # суперсэмплинг для сглаживания кругов и звёзд

# Палитра (см. src/styles/tokens.css)
VOID = (7, 4, 22)
DEEP = (15, 9, 40)
NEBULA_VIOLET = (124, 92, 255)
NEBULA_BLUE = (79, 124, 255)
NEBULA_CYAN = (99, 230, 255)
NEBULA_ORCHID = (168, 124, 255)


def lerp(a: tuple, b: tuple, t: float) -> tuple:
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def smoothstep(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3.0 - 2.0 * x)


_grids: dict[tuple[int, int], tuple[np.ndarray, np.ndarray]] = {}


def grids(h: int, w: int):
    key = (h, w)
    if key not in _grids:
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        _grids[key] = (xx, yy)
    return _grids[key]


def background(w: int, h: int) -> np.ndarray:
    """Вертикальный градиент + диагональный «сдвиг» в синеву."""
    y = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    x = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]

    top = np.array(lerp(VOID, DEEP, 0.55), dtype=np.float32)
    mid = np.array((38, 22, 82), dtype=np.float32)
    low = np.array((18, 10, 48), dtype=np.float32)
    bottom = np.array(VOID, dtype=np.float32)

    img = np.empty((h, w, 3), dtype=np.float32)
    for c in range(3):
        col = np.interp(y[:, 0], [0.0, 0.55, 0.85, 1.0],
                        [top[c], mid[c], low[c], bottom[c]]).astype(np.float32)
        img[:, :, c] = col[:, None]

    # диагональный холодный оттенок
    diag = (x * 0.7 + y * 0.3)
    img[:, :, 2] += diag * 10.0
    return img


def blob(img: np.ndarray, cx: float, cy: float, rx: float, ry: float,
         color: tuple, alpha: float, power: float = 2.0) -> None:
    h, w = img.shape[:2]
    xx, yy = grids(h, w)
    d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
    m = (np.clip(1.0 - d, 0.0, 1.0) ** power) * alpha
    m = m[:, :, None]
    img *= 1.0 - m
    img += np.array(color, dtype=np.float32) * m


def draw_stars(frame: Image.Image, rng: np.random.Generator, t: float,
               count: int, w: int, h: int) -> None:
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for _ in range(count):
        x = rng.uniform(0, w)
        y = rng.uniform(0, h * 0.92)
        r = rng.uniform(0.7, 2.0)
        phase = rng.uniform(0, math.tau)
        tw = 0.55 + 0.45 * math.sin(phase + t * math.tau)
        a = int(40 + 170 * tw * rng.uniform(0.4, 1.0))
        tint = rng.choice([(255, 255, 255), (190, 225, 255), (215, 200, 255)])
        d.ellipse((x - r, y - r, x + r, y + r), fill=(*tint, a))
    frame.alpha_composite(layer)


def draw_waves(frame: Image.Image, t: float, w: int, h: int) -> None:
    """Мягкие «волны» у нижней кромки — отсылка к референсу."""
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    base_y = h * 0.86
    colors = [
        (79, 124, 255, 34),
        (99, 230, 255, 26),
        (139, 109, 255, 30),
    ]
    for i, color in enumerate(colors):
        pts = []
        amp = h * (0.028 + 0.012 * i)
        length = w * (0.55 + 0.25 * i)
        speed = (i + 1) * 0.5
        phase = t * math.tau * speed + i * 1.7
        for k in range(0, 41):
            x = w * k / 40
            y = base_y + i * h * 0.035 + amp * math.sin(x / length * math.tau + phase)
            pts.append((x, y))
        pts += [(w, h), (0, h)]
        d.polygon(pts, fill=color)
    layer = layer.filter(ImageFilter.GaussianBlur(radius=w * 0.004))
    frame.alpha_composite(layer)


def draw_planet(frame: Image.Image, cx: float, cy: float, r: float,
                t: float, tilt_deg: float = -16.0) -> None:
    w, h = frame.size
    xx, yy = grids(h, w)

    # атмосферное свечение
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gr = r * 2.4
    gd.ellipse((cx - gr, cy - gr, cx + gr, cy + gr), fill=(99, 230, 255, 26))
    glow = glow.filter(ImageFilter.GaussianBlur(radius=r * 0.35))
    frame.alpha_composite(glow)

    # кольцо (задняя половина)
    size = int(r * 5)
    ring = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    rd = ImageDraw.Draw(ring)
    bbox = (size / 2 - r * 2.05, size / 2 - r * 0.58,
            size / 2 + r * 2.05, size / 2 + r * 0.58)
    rd.ellipse(bbox, outline=(179, 155, 255, 120), width=max(2, int(r * 0.085)))
    rd.ellipse(
        (size / 2 - r * 1.75, size / 2 - r * 0.48,
         size / 2 + r * 1.75, size / 2 + r * 0.48),
        outline=(120, 226, 255, 70), width=max(1, int(r * 0.03)))
    ring = ring.rotate(tilt_deg, resample=Image.BICUBIC)
    frame.alpha_composite(ring, (int(cx - size / 2), int(cy - size / 2)))

    # тело планеты через numpy (плавные градиенты)
    arr = np.asarray(frame.convert("RGB"), dtype=np.float32)
    dx = (xx - cx) / r
    dy = (yy - cy) / r
    dist = np.sqrt(dx * dx + dy * dy)
    mask = np.clip((1.0 - dist) * r * 1.7, 0.0, 1.0)

    light = np.clip(0.62 - 0.55 * dx - 0.62 * dy, 0.0, 1.0) ** 1.15
    c_dark = np.array((62, 36, 120), dtype=np.float32)
    c_mid = np.array((136, 104, 210), dtype=np.float32)
    c_light = np.array((226, 210, 255), dtype=np.float32)
    body = (c_mid[None, None, :] * (1.0 - light[:, :, None])
            + c_light[None, None, :] * light[:, :, None])
    body = body * 0.65 + c_dark[None, None, :] * 0.35

    # голубой контровой свет слева-сверху (плоский стиль — без «глянца»)
    rim = np.clip((dist - 0.84) * 9.0, 0.0, 1.0) * np.clip(0.8 - 0.5 * dx - 0.5 * dy, 0.0, 1.0)
    rim = rim * mask
    body = body * (1.0 - rim[:, :, None] * 0.62)
    body += np.array((99, 230, 255), dtype=np.float32) * rim[:, :, None] * 0.5

    # лёгкие полосы атмосферы — плоская графика
    bands = 0.028 * np.sin(dy * 7.5 + t * math.tau) * mask
    body += bands[:, :, None] * 14.0

    arr = arr * (1.0 - mask[:, :, None]) + body * mask[:, :, None]
    frame.paste(Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)), (0, 0))

    # кольцо (передняя половина)
    front = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    fd = ImageDraw.Draw(front)
    fd.arc(bbox, start=0, end=180, fill=(196, 176, 255, 200),
           width=max(2, int(r * 0.085)))
    fd.arc(
        (size / 2 - r * 1.75, size / 2 - r * 0.48,
         size / 2 + r * 1.75, size / 2 + r * 0.48),
        start=0, end=180, fill=(120, 226, 255, 165), width=max(1, int(r * 0.03)))
    front = front.rotate(tilt_deg, resample=Image.BICUBIC)
    frame.alpha_composite(front, (int(cx - size / 2), int(cy - size / 2)))

    # орбитальные дуги
    orbits = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    od = ImageDraw.Draw(orbits)
    orx, ory = r * 2.9, r * 1.05
    od.arc((cx - orx, cy - ory, cx + orx, cy + ory), 200, 340,
           fill=(168, 150, 255, 55), width=max(1, int(r * 0.012)))
    orx, ory = r * 3.4, r * 1.5
    od.arc((cx - orx, cy - ory, cx + orx, cy + ory), 210, 300,
           fill=(99, 230, 255, 38), width=1)
    frame.alpha_composite(orbits)


def vignette(arr: np.ndarray) -> np.ndarray:
    h, w = arr.shape[:2]
    xx, yy = grids(h, w)
    nx = (xx / w - 0.5) * 2.0
    ny = (yy / h - 0.5) * 2.0
    d = np.sqrt(nx * nx + ny * ny)
    v = 1.0 - 0.45 * smoothstep((d - 0.55) / 0.9)
    return arr * v[:, :, None]


def render_frame(w: int, h: int, t: float, seed: int, variant: str) -> Image.Image:
    W, H = int(w * SS), int(h * SS)
    s = min(W, H) / 900.0

    arr = background(W, H)

    # туманность — медленно дышит и смещается
    drift = math.sin(t * math.tau) * W * 0.02
    bob = math.cos(t * math.tau) * H * 0.015
    blob(arr, W * 0.28 + drift, H * 0.22 + bob, W * 0.62, H * 0.28,
         NEBULA_VIOLET, 0.30)
    blob(arr, W * 0.78 - drift * 0.6, H * 0.34 - bob, W * 0.55, H * 0.24,
         NEBULA_BLUE, 0.24)
    blob(arr, W * 0.52, H * 0.62 + bob * 1.4, W * 0.7, H * 0.22,
         NEBULA_CYAN, 0.10)
    blob(arr, W * 0.12, H * 0.78 - bob, W * 0.5, H * 0.2,
         NEBULA_ORCHID, 0.16)

    arr = vignette(arr)
    arr += np.random.default_rng(seed).normal(0, 2.0, (H, W, 1)).astype(np.float32)

    frame = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).convert("RGBA")

    rng = np.random.default_rng(seed + 7)
    draw_stars(frame, rng, t, int(150 * (W * H) / (900 * 1600)) + 40, W, H)
    draw_waves(frame, t, W, H)

    if variant == "desktop":
        cx, cy, r = W * 0.80, H * 0.30, H * 0.17
    elif variant == "tablet-landscape":
        cx, cy, r = W * 0.78, H * 0.26, H * 0.20
    elif variant == "fold":
        cx, cy, r = W * 0.72, H * 0.24, H * 0.14
    elif variant == "phone-wide":
        cx, cy, r = W * 0.70, H * 0.22, H * 0.115
    elif variant == "phone-tall":
        cx, cy, r = W * 0.66, H * 0.22, H * 0.115
    else:  # phone
        cx, cy, r = W * 0.68, H * 0.20, H * 0.10

    # лёгкий параллакс планеты
    draw_planet(frame, cx + math.sin(t * math.tau) * r * 0.06,
                cy + math.cos(t * math.tau) * r * 0.04, r, t)

    out = frame.convert("RGB").resize((w, h), Image.LANCZOS)
    return out


def encode(frames_dir: Path, out_mp4: Path, w: int, h: int) -> None:
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-framerate", str(FPS), "-i", str(frames_dir / "%04d.png"),
        "-c:v", "libx264", "-preset", "slow", "-crf", "26",
        "-pix_fmt", "yuv420p", "-profile:v", "high",
        "-movflags", "+faststart", str(out_mp4),
    ]
    subprocess.run(cmd, check=True)


def encode_reverse(src: Path, dst: Path) -> None:
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error", "-i", str(src),
        "-vf", "reverse", "-c:v", "libx264", "-preset", "medium", "-crf", "26",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(dst),
    ]
    subprocess.run(cmd, check=True)


def build_variant(name: str, size: tuple[int, int], preview: bool = False) -> None:
    w, h = size
    total = 1 if preview else int(FPS * DURATION)
    tmp = Path(tempfile.mkdtemp(prefix=f"spacehack-intro-{name}-"))
    try:
        for i in range(total):
            t = i / total  # 0..1 без повтора последнего кадра
            img = render_frame(w, h, t, seed=hash(name) & 0xFFFF, variant=name)
            img.save(tmp / f"{i:04d}.png")
            if i % 24 == 0:
                print(f"[{name}] кадр {i + 1}/{total}", flush=True)

        OUT_DIR.mkdir(parents=True, exist_ok=True)
        if preview:
            img.save(OUT_DIR / f"{name}.jpg", quality=82, optimize=True)
            print(f"[{name}] превью: {OUT_DIR / (name + '.jpg')}")
            return

        fwd = OUT_DIR / f"{name}-fwd.mp4"
        rev = OUT_DIR / f"{name}-rev.mp4"
        encode(tmp, fwd, w, h)
        encode_reverse(fwd, rev)
        Image.open(tmp / "0000.png").save(OUT_DIR / f"{name}.jpg", quality=82, optimize=True)
        print(f"[{name}] готово: {fwd.name} + {rev.name}", flush=True)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", help="сделать только один вариант, например phone")
    parser.add_argument("--preview", action="store_true", help="только постер (1 кадр)")
    args = parser.parse_args()

    targets = {args.only: VARIANTS[args.only]} if args.only else VARIANTS
    if args.only and args.only not in VARIANTS:
        raise SystemExit(f"Неизвестный вариант: {args.only}. Доступны: {', '.join(VARIANTS)}")

    for name, size in targets.items():
        build_variant(name, size, preview=args.preview)


if __name__ == "__main__":
    main()
