/**
 * Рендер карточки-воспоминания в canvas.
 *
 * Одна и та же функция рисует превью и файл для скачивания: превью —
 * это тот же canvas, уменьшенный через CSS, поэтому картинка совпадает
 * с тем, что уйдёт пользователю.
 */

import type { CardDesign, CardFormat, CardLayout } from './cardTemplates';

export interface CardContent {
  name: string;
  quote: string;
}

export interface CardOptions extends CardContent {
  design: CardDesign;
  /** Необязательный кадр: фото пользователя. */
  photo?: HTMLImageElement | null;
}

const DISPLAY = "'Golos Text', 'IBM Plex Sans', sans-serif";
const BODY = "'IBM Plex Sans', system-ui, sans-serif";

/** Палитра сайта: карточка живёт в тех же пяти цветах. */
const INK = '#2F3E4E';
const PAPER = '#F4F6F8';

export function cardSize(format: CardFormat): { width: number; height: number } {
  if (format === 'square') return { width: 1080, height: 1080 };
  if (format === 'story') return { width: 1080, height: 1920 };
  return { width: 1080, height: 1350 };
}

export function cardFormatLabel(format: CardFormat): string {
  if (format === 'square') return '1080 × 1080';
  if (format === 'story') return '1080 × 1920';
  return '1080 × 1350';
}

const hash = (value: string): number => {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
};

const rgba = (hex: string, alpha: number): string => {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((char) => char + char).join('') : clean;
  const value = Number.parseInt(full, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** Смесь двух цветов палитры: share — доля первого цвета (0…1). */
const mix = (from: string, to: string, share: number): string => {
  const parse = (hex: string) => {
    const clean = hex.replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((char) => char + char).join('') : clean;
    const value = Number.parseInt(full, 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  };
  const a = parse(from);
  const b = parse(to);
  const channel = (index: number) => Math.round(a[index] * share + b[index] * (1 - share));
  return `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`;
};

const wrapLines = (
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  // Длинное слово без пробелов не должно вылезать за карточку:
  // дробим его по символам до ширины строки.
  const tokens: string[] = [];
  for (const word of words) {
    if (ctx.measureText(word).width <= maxWidth) {
      tokens.push(word);
      continue;
    }
    let rest = word;
    while (rest.length > 0) {
      let cut = rest.length;
      while (cut > 1 && ctx.measureText(rest.slice(0, cut)).width > maxWidth) cut -= 1;
      tokens.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
  }

  const lines: string[] = [];
  let line = '';

  for (const word of tokens) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
      continue;
    }

    if (line) lines.push(line);
    line = word;

    if (lines.length === maxLines) break;
  }

  if (line && lines.length < maxLines) lines.push(line);
  if (lines.length === 0) return [];

  // Если текст не поместился — обрезаем последнюю строку многоточием.
  const consumed = lines.join(' ').replace(/\s+/g, ' ');
  const normalized = text.trim().replace(/\s+/g, ' ');
  if (consumed.length < normalized.length) {
    let last = lines[lines.length - 1];
    while (last.length > 0 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[lines.length - 1] = `${last.trimEnd()}…`;
  }

  return lines;
};

/**
 * Техническая сетка точек вместо «звёзд»: ровный растр по всей карточке,
 * как миллиметровка в швейцарском плакате. Плотность задаёт seed.
 */
function drawDotGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  seed: number,
): void {
  const step = Math.max(18, Math.round(width * 0.026));
  const offset = (seed % step) / 2;
  ctx.fillStyle = rgba(INK, 0.18);
  for (let y = offset; y < height; y += step) {
    for (let x = offset; x < width; x += step) {
      ctx.fillRect(x, y, 2, 2);
    }
  }
}

interface SceneMetrics {
  width: number;
  height: number;
  pad: number;
  design: CardDesign;
  /** Планета уходит вниз, когда текст стоит сверху. */
  planetLow: boolean;
  seed: number;
}

function drawScene(ctx: CanvasRenderingContext2D, metrics: SceneMetrics): void {
  const { width, height, design, seed, planetLow } = metrics;
  const { template } = design;

  // Плоская заливка: цвет шаблона, смешанный с бумагой. Никакого градиента.
  ctx.fillStyle = mix(template.colors[1], PAPER, template.tone);
  ctx.fillRect(0, 0, width, height);

  // «Без шаблона» — только заливка: ни сетки, ни планеты.
  if (template.flat) return;

  drawDotGrid(ctx, width, height, seed);

  if (design.planet === 'none') return;

  // Планета — плоский круг с линейкой: геометрическая форма, не «3D-шарик».
  const radius = width * 0.235 * design.planetScale;
  const cx = design.planet === 'right' ? width * 0.83 : width * 0.17;
  const cy = height * (planetLow ? 0.72 : 0.27);

  ctx.fillStyle = rgba(PAPER, 0.55);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = rgba(INK, 0.55);
  ctx.lineWidth = Math.max(2, width * 0.0035);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Орбита — тонкий эллипс акцента, один штрих.
  ctx.strokeStyle = rgba(design.accent, 0.75);
  ctx.lineWidth = Math.max(2, width * 0.004);
  ctx.beginPath();
  ctx.ellipse(cx, cy, radius * 1.68, radius * 0.38, -0.3, 0, Math.PI * 2);
  ctx.stroke();
}

/** Кадр на всю карточку: object-fit: cover + зум и вертикальный фокус. */
function drawCoverPhoto(
  ctx: CanvasRenderingContext2D,
  photo: HTMLImageElement,
  width: number,
  height: number,
  design: CardDesign,
): void {
  const scale = Math.max(width / photo.width, height / photo.height) * design.photoZoom;
  const drawWidth = photo.width * scale;
  const drawHeight = photo.height * scale;
  const x = (width - drawWidth) / 2;
  const y = (height - drawHeight) * clamp(design.photoShift / 100, 0, 1);

  ctx.drawImage(photo, x, y, drawWidth, drawHeight);
}

/** Кадр-«полароид»: наклонная карточка в верхнем углу, снимок не мешает тексту. */
function drawFramedPhoto(
  ctx: CanvasRenderingContext2D,
  photo: HTMLImageElement,
  width: number,
  pad: number,
  design: CardDesign,
): void {
  const frameWidth = width * 0.4;
  const frameHeight = frameWidth * 1.14;
  const margin = width * 0.022;
  const cx = width - pad - frameWidth / 2;
  const cy = pad + width * 0.18 + frameHeight / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.065);

  const paperW = frameWidth + margin * 2;
  // Нижнее поле шире: подпись под фотографией не липнет к снимку.
  const paperH = frameHeight + margin * 4.6;
  ctx.fillStyle = rgba(PAPER, 0.97);
  ctx.fillRect(-paperW / 2, -paperH / 2, paperW, paperH);

  ctx.save();
  ctx.beginPath();
  ctx.rect(-frameWidth / 2, -frameHeight / 2, frameWidth, frameHeight);
  ctx.clip();

  const scale = Math.max(frameWidth / photo.width, frameHeight / photo.height) * design.photoZoom;
  const drawWidth = photo.width * scale;
  const drawHeight = photo.height * scale;
  const x = -frameWidth / 2 + (frameWidth - drawWidth) / 2;
  const y = -frameHeight / 2 + (frameHeight - drawHeight) * clamp(design.photoShift / 100, 0, 1);
  ctx.drawImage(photo, x, y, drawWidth, drawHeight);
  ctx.restore();

  // Подпись на полароиде — в нижнем поле, ниже края снимка.
  ctx.fillStyle = rgba(INK, 0.85);
  ctx.font = `500 ${Math.round(width * 0.024)}px ${BODY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('spaceHack', 0, paperH / 2 - margin * 1.7);
  ctx.textAlign = 'left';
  ctx.restore();
}

/**
 * Плашка под текстом: ровная заливка палитры, плотность задаёт ползунок.
 * На фото затемняем только полосу с текстом, а не весь снимок: кадр
 * остаётся видимым, а подпись читается.
 */
function drawVeil(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  design: CardDesign,
  onPhoto: boolean,
): void {
  const alpha = clamp(design.veil / 100, 0, 0.95);
  if (!onPhoto) {
    // На шаблоне фон уже ровный и текст тёмный: дополнительная плашка не нужна.
    return;
  }

  ctx.fillStyle = rgba(INK, alpha * 0.9);
  if (design.layout === 'top') {
    ctx.fillRect(0, 0, width, height * 0.3);
  } else if (design.layout === 'split') {
    ctx.fillRect(0, 0, width, height * 0.22);
    ctx.fillRect(0, height * 0.7, width, height * 0.3);
  } else if (design.layout === 'center') {
    ctx.fillRect(0, height * 0.3, width, height * 0.48);
  } else {
    ctx.fillRect(0, height * 0.54, width, height * 0.46);
  }
}

function drawLogo(
  ctx: CanvasRenderingContext2D,
  pad: number,
  width: number,
  accent: string,
  onPhoto: boolean,
): void {
  const logoX = pad;
  const logoY = pad + 12;
  const logoR = 15;
  const ink = onPhoto ? PAPER : INK;

  ctx.strokeStyle = rgba(onPhoto ? PAPER : accent, 0.9);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(logoX, logoY, logoR * 2.1, logoR * 0.72, -0.3, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(logoX, logoY, logoR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = ink;
  ctx.font = `600 ${Math.round(width * 0.031)}px ${DISPLAY}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('spaceHack', logoX + logoR * 2.7, logoY);
}

type TextKind = 'name' | 'quote' | 'extra';

interface TextPart {
  kind: TextKind;
  lines: string[];
  size: number;
  lineHeight: number;
  gapBefore: number;
}

interface TextBlock {
  parts: TextPart[];
  x: number;
  align: CanvasTextAlign;
  top: number;
  clipTop: number;
  clipBottom: number;
}

interface FitOptions {
  maxSize: number;
  minSize: number;
  maxWidth: number;
  maxLines: number;
  weight: number;
  family: string;
  ratio: number;
}

/** Подбирает кегль так, чтобы текст уложился в строки и не обрезался. */
function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  options: FitOptions,
): { lines: string[]; size: number; lineHeight: number } {
  let size = options.maxSize;
  let lines: string[] = [];

  for (let attempt = 0; attempt < 16; attempt += 1) {
    ctx.font = `${options.weight} ${Math.max(1, Math.round(size))}px ${options.family}`;
    lines = wrapLines(ctx, text, options.maxWidth, options.maxLines);
    const ellipsized = lines.length > 0 && lines[lines.length - 1].endsWith('…');
    if (!ellipsized || size <= options.minSize) break;
    size = Math.max(options.minSize, size * 0.93);
  }

  return { lines, size, lineHeight: size * options.ratio };
}

function layoutText(
  ctx: CanvasRenderingContext2D,
  options: CardOptions,
  width: number,
  height: number,
  pad: number,
): TextBlock {
  const { design } = options;
  const layout: CardLayout = design.layout;
  const scale = design.textScale ?? 1;
  // Кадр «В рамке» занимает правый верхний угол — текст не должен под него залезать.
  const framed = Boolean(options.photo) && design.photoMode === 'frame';
  const centered = layout === 'center' && !framed;

  // Горизонталь: сдвиг не выводит текст за поля карточки.
  let x = centered ? width / 2 + width * design.textX : pad + width * design.textX;
  if (centered) {
    x = clamp(x, pad + width * 0.12, width - pad - width * 0.12);
  } else {
    x = clamp(x, pad, width * 0.38);
  }
  const maxWidth = centered
    ? Math.min(width - pad * 2, 2 * Math.min(x - pad, width - pad - x))
    : width - pad - x;
  const safeWidth = Math.max(
    width * 0.28,
    framed && layout !== 'classic' ? Math.min(maxWidth, width * 0.5) : maxWidth,
  );

  const name = options.name.trim() || 'Без имени';
  const quote = options.quote.trim();
  const extras = (design.extraTexts ?? []).filter((block) => block.text.trim());

  interface Spec {
    kind: TextKind;
    text: string;
    maxSize: number;
    minSize: number;
    maxLines: number;
    weight: number;
    family: string;
    ratio: number;
    gap: number;
  }

  const specs: Spec[] = [
    {
      kind: 'name',
      text: name,
      maxSize: width * 0.082 * scale,
      minSize: width * 0.04 * scale,
      maxLines: 3,
      weight: 600,
      family: DISPLAY,
      ratio: 1.14,
      gap: 0,
    },
  ];

  if (design.showQuote && quote) {
    specs.push({
      kind: 'quote',
      text: quote,
      maxSize: width * 0.032 * scale,
      minSize: width * 0.018 * scale,
      maxLines: 4,
      weight: 400,
      family: BODY,
      ratio: 1.42,
      gap: width * 0.05 * scale,
    });
  }

  for (const block of extras) {
    specs.push({
      kind: 'extra',
      text: block.text,
      maxSize: width * 0.032 * scale * clamp(block.scale ?? 1, 0.6, 1.8),
      minSize: width * 0.017 * scale,
      maxLines: 4,
      weight: 400,
      family: BODY,
      ratio: 1.42,
      gap: width * 0.032 * scale,
    });
  }

  const topSafe = pad + (design.showLogo ? width * 0.115 : width * 0.045);
  const bottomSafe = height - pad * 2.15;
  const available = Math.max(width * 0.2, bottomSafe - topSafe);

  const build = (factor: number): TextPart[] =>
    specs
      .map((spec, index) => {
        const fitted = fitText(ctx, spec.text, {
          maxSize: spec.maxSize * factor,
          minSize: spec.minSize * factor,
          maxWidth: safeWidth,
          maxLines: spec.maxLines,
          weight: spec.weight,
          family: spec.family,
          ratio: spec.ratio,
        });
        return {
          kind: spec.kind,
          lines: fitted.lines,
          size: fitted.size,
          lineHeight: fitted.lineHeight,
          gapBefore: index === 0 ? 0 : spec.gap * factor,
        };
      })
      .filter((part) => part.lines.length > 0);

  const measure = (parts: TextPart[]) =>
    parts.reduce((sum, part) => sum + part.gapBefore + part.lines.length * part.lineHeight, 0);

  let factor = 1;
  let parts = build(factor);
  let total = measure(parts);
  for (let attempt = 0; attempt < 8 && total > available && factor > 0.5; attempt += 1) {
    factor = Math.max(0.5, factor * Math.max(0.72, available / total));
    parts = build(factor);
    total = measure(parts);
  }

  let top = topSafe;
  if (layout === 'classic') {
    top = bottomSafe - total;
  } else if (layout === 'center') {
    top = height * 0.52 - total / 2;
  } else if (layout === 'split') {
    // Имя остаётся сверху, подпись и дополнительные блоки — у нижнего края.
    const rest = parts.slice(1);
    if (rest.length > 0) {
      const restHeight = measure(rest);
      rest[0].gapBefore = Math.max(rest[0].gapBefore, bottomSafe - topSafe - restHeight);
    }
    top = topSafe;
  }

  top += height * design.textY;
  const maxTop = Math.max(topSafe, bottomSafe - total);
  top = clamp(top, topSafe, maxTop);

  return {
    parts,
    x,
    align: centered ? 'center' : 'left',
    top,
    clipTop: topSafe,
    clipBottom: bottomSafe,
  };
}

export function drawCard(canvas: HTMLCanvasElement, options: CardOptions): void {
  const { design, photo } = options;
  const { width, height } = cardSize(design.format);
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const pad = width * 0.064;
  const seed = hash(`${design.template.id}:${options.name}:${design.layout}`);
  const hasPhoto = Boolean(photo);
  const coverPhoto = hasPhoto && design.photoMode === 'cover';
  const framedPhoto = hasPhoto && design.photoMode === 'frame';

  if (coverPhoto && photo) {
    drawCoverPhoto(ctx, photo, width, height, design);
  } else {
    drawScene(ctx, {
      width,
      height,
      pad,
      design,
      planetLow: design.layout === 'top',
      seed,
    });
  }

  drawVeil(ctx, width, height, design, coverPhoto);

  if (framedPhoto && photo) {
    drawFramedPhoto(ctx, photo, width, pad, design);
  }

  // Тонкая линейка в нижней части — держит композицию и заменяет «орбиту».
  ctx.save();
  ctx.strokeStyle = rgba(coverPhoto ? PAPER : INK, 0.22);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, height - pad * 1.1);
  ctx.lineTo(width - pad, height - pad * 1.1);
  ctx.stroke();
  ctx.restore();

  if (design.showLogo) {
    drawLogo(ctx, pad, width, design.accent, coverPhoto);
  }

  const block = layoutText(ctx, options, width, height, pad);

  // Текст режется по безопасной области карточки: даже длинное слово
  // или сильный сдвиг не выходят за поля.
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad * 0.5, block.clipTop, width - pad, block.clipBottom - block.clipTop);
  ctx.clip();
  ctx.textBaseline = 'top';
  ctx.textAlign = block.align;

  let cursor = block.top;
  for (const part of block.parts) {
    cursor += part.gapBefore;
    const isName = part.kind === 'name';
    ctx.fillStyle = coverPhoto
      ? isName
        ? PAPER
        : rgba(PAPER, 0.84)
      : isName
        ? INK
        : rgba(INK, 0.78);
    ctx.font = `${isName ? 600 : 400} ${Math.max(1, Math.round(part.size))}px ${
      isName ? DISPLAY : BODY
    }`;
    for (const line of part.lines) {
      ctx.fillText(line, block.x, cursor);
      cursor += part.lineHeight;
    }
  }
  ctx.restore();

  if (design.showFrame) {
    ctx.textAlign = 'left';
    ctx.strokeStyle = rgba(coverPhoto ? PAPER : INK, 0.3);
    ctx.lineWidth = 2;
    ctx.strokeRect(pad * 0.55, pad * 0.55, width - pad * 1.1, height - pad * 1.1);
  }
}
