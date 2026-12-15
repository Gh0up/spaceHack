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

const DISPLAY = "'Unbounded', 'Manrope', sans-serif";
const BODY = "'Manrope', system-ui, sans-serif";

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

const wrapLines = (
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let line = '';

  for (const word of words) {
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
  const consumed = lines.join(' ');
  if (consumed.length < text.trim().length) {
    let last = lines[lines.length - 1];
    while (last.length > 0 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[lines.length - 1] = `${last.trimEnd()}…`;
  }

  return lines;
};

function drawStars(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  seed: number,
  count: number,
): void {
  let state = seed || 1;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };

  for (let index = 0; index < count; index += 1) {
    const x = next() * width;
    const y = next() * height * 0.78;
    const size = next() * 2.6 + 0.6;
    const alpha = next() * 0.55 + 0.2;
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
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

  const background = ctx.createLinearGradient(0, 0, width * 0.55, height);
  background.addColorStop(0, template.colors[0]);
  background.addColorStop(0.52, template.colors[1]);
  background.addColorStop(1, template.colors[2]);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  // «Без шаблона» — только градиент: ни звёзд, ни планеты, ни туманности.
  if (template.flat) return;

  const nebula = ctx.createRadialGradient(
    width * 0.18,
    height * 0.14,
    0,
    width * 0.18,
    height * 0.14,
    width * 0.7,
  );
  nebula.addColorStop(0, rgba(design.accent, 0.16));
  nebula.addColorStop(1, rgba(design.accent, 0));
  ctx.fillStyle = nebula;
  ctx.fillRect(0, 0, width, height);

  drawStars(ctx, width, height, seed, 120);

  if (design.planet === 'none') return;

  const radius = width * 0.235 * design.planetScale;
  const cx = design.planet === 'right' ? width * 0.83 : width * 0.17;
  const cy = height * (planetLow ? 0.72 : 0.27);

  const glow = ctx.createRadialGradient(cx, cy, radius * 0.5, cx, cy, radius * 2.1);
  glow.addColorStop(0, rgba(design.accent, 0.24));
  glow.addColorStop(1, rgba(design.accent, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 2.1, 0, Math.PI * 2);
  ctx.fill();

  const body = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  body.addColorStop(0, '#efe6ff');
  body.addColorStop(0.48, '#a98bff');
  body.addColorStop(1, '#4c2f9c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  // Кольца планеты.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.3);

  ctx.strokeStyle = rgba(design.accent, 0.75);
  ctx.lineWidth = Math.max(2, width * 0.005);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.75, radius * 0.4, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = Math.max(1, width * 0.002);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.52, radius * 0.33, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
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

  const tint = ctx.createLinearGradient(0, 0, width * 0.4, height);
  tint.addColorStop(0, rgba(design.template.colors[0], 0.35));
  tint.addColorStop(1, rgba(design.template.colors[2], 0.5));
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, width, height);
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
  const paperH = frameHeight + margin * 2.8;
  ctx.fillStyle = 'rgba(248, 245, 255, 0.94)';
  ctx.beginPath();
  ctx.roundRect(-paperW / 2, -paperH / 2, paperW, paperH, width * 0.018);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-frameWidth / 2, -frameHeight / 2, frameWidth, frameHeight, width * 0.012);
  ctx.clip();

  const scale = Math.max(frameWidth / photo.width, frameHeight / photo.height) * design.photoZoom;
  const drawWidth = photo.width * scale;
  const drawHeight = photo.height * scale;
  const x = -frameWidth / 2 + (frameWidth - drawWidth) / 2;
  const y = -frameHeight / 2 + (frameHeight - drawHeight) * clamp(design.photoShift / 100, 0, 1);
  ctx.drawImage(photo, x, y, drawWidth, drawHeight);
  ctx.restore();

  // Подпись на полароиде.
  ctx.fillStyle = 'rgba(24, 14, 52, 0.78)';
  ctx.font = `500 ${Math.round(width * 0.024)}px ${BODY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('spaceHack', 0, paperH / 2 - margin * 1.15);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawVeil(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  design: CardDesign,
): void {
  const alpha = clamp(design.veil / 100, 0, 0.95);
  let gradient: CanvasGradient;

  if (design.layout === 'top') {
    gradient = ctx.createLinearGradient(0, 0, 0, height * 0.72);
    gradient.addColorStop(0, `rgba(6, 4, 20, ${alpha})`);
    gradient.addColorStop(0.55, `rgba(6, 4, 20, ${alpha * 0.55})`);
    gradient.addColorStop(1, 'rgba(6, 4, 20, 0)');
  } else if (design.layout === 'center') {
    gradient = ctx.createRadialGradient(
      width / 2,
      height * 0.56,
      0,
      width / 2,
      height * 0.56,
      width * 0.86,
    );
    gradient.addColorStop(0, `rgba(6, 4, 20, ${alpha * 0.9})`);
    gradient.addColorStop(0.7, `rgba(6, 4, 20, ${alpha * 0.45})`);
    gradient.addColorStop(1, 'rgba(6, 4, 20, 0)');
  } else {
    gradient = ctx.createLinearGradient(0, height * 0.36, 0, height);
    gradient.addColorStop(0, 'rgba(6, 4, 20, 0)');
    gradient.addColorStop(1, `rgba(6, 4, 20, ${alpha})`);
  }

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function drawLogo(
  ctx: CanvasRenderingContext2D,
  pad: number,
  width: number,
  accent: string,
): void {
  const logoX = pad;
  const logoY = pad + 12;
  const logoR = 15;

  ctx.strokeStyle = rgba(accent, 0.9);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(logoX, logoY, logoR * 2.1, logoR * 0.72, -0.3, 0, Math.PI * 2);
  ctx.stroke();

  const ball = ctx.createLinearGradient(
    logoX - logoR,
    logoY - logoR,
    logoX + logoR,
    logoY + logoR,
  );
  ball.addColorStop(0, '#e7dcff');
  ball.addColorStop(1, '#7a5cff');
  ctx.fillStyle = ball;
  ctx.beginPath();
  ctx.arc(logoX, logoY, logoR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(244, 241, 255, 0.94)';
  ctx.font = `500 ${Math.round(width * 0.031)}px ${DISPLAY}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('spaceHack', logoX + logoR * 2.7, logoY);
}

interface TextBlock {
  nameLines: string[];
  nameSize: number;
  nameLineHeight: number;
  quoteLines: string[];
  quoteLineHeight: number;
  x: number;
  align: CanvasTextAlign;
  nameTop: number;
  quoteTop: number;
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
  const maxWidth = width - pad * 2;

  let nameSize = Math.round(width * 0.082);
  const name = options.name.trim() || 'Без имени';

  let nameLines: string[] = [];
  for (let attempt = 0; attempt < 10; attempt += 1) {
    ctx.font = `500 ${nameSize}px ${DISPLAY}`;
    nameLines = wrapLines(ctx, name, layout === 'center' ? maxWidth * 0.86 : maxWidth, 2);
    if (nameLines.length <= 1) break;
    nameSize = Math.round(nameSize * 0.9);
  }

  const quoteSize = Math.round(width * 0.031);
  const quote = options.quote.trim();
  ctx.font = `400 ${quoteSize}px ${BODY}`;
  const quoteLines =
    design.showQuote && quote
      ? wrapLines(ctx, quote, maxWidth * (layout === 'center' ? 0.8 : 0.92), layout === 'split' ? 2 : 3)
      : [];

  const nameLineHeight = nameSize * 1.12;
  const quoteLineHeight = width * 0.045;
  const gap = width * 0.055;
  const nameSpan = (nameLines.length - 1) * nameLineHeight;
  const blockSpan =
    nameSpan + nameSize * 0.72 + (quoteLines.length > 0 ? gap + (quoteLines.length - 1) * quoteLineHeight : 0);

  const topOffset = design.showLogo ? width * 0.108 : width * 0.045;
  let nameTop: number;

  if (layout === 'top') {
    nameTop = pad + topOffset + nameSize;
  } else if (layout === 'split') {
    nameTop = pad + topOffset + nameSize * 0.55;
  } else if (layout === 'center') {
    nameTop = height * 0.55;
  } else {
    nameTop = height - pad * 2.7 - blockSpan + nameSize * 0.86;
  }

  const quoteTop = layout === 'split'
    ? height - pad * 2.5 - Math.max(0, quoteLines.length - 1) * quoteLineHeight
    : nameTop + nameSpan + nameSize * 0.72 + gap;

  return {
    nameLines,
    nameSize,
    nameLineHeight,
    quoteLines,
    quoteLineHeight,
    x: layout === 'center' ? width / 2 : pad,
    align: layout === 'center' ? 'center' : 'left',
    nameTop,
    quoteTop,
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

  drawVeil(ctx, width, height, design);

  if (framedPhoto && photo) {
    drawFramedPhoto(ctx, photo, width, pad, design);
  }

  // Тонкая орбита в нижней части — заполняет пустоту и держит стиль.
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(width * 0.72, height * 0.86, width * 0.5, width * 0.14, -0.22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  if (design.showLogo) {
    drawLogo(ctx, pad, width, design.accent);
  }

  const block = layoutText(ctx, options, width, height, pad);
  // Сдвиг текста: пользователь тянет блок прямо на превью.
  block.x += width * design.textX;
  block.nameTop += height * design.textY;
  block.quoteTop += height * design.textY;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = block.align;

  const maxTextWidth = width - pad * 2;
  const nameGradient = ctx.createLinearGradient(pad, 0, pad + maxTextWidth * 0.9, 0);
  nameGradient.addColorStop(0, '#ffffff');
  nameGradient.addColorStop(0.62, '#e4dcff');
  nameGradient.addColorStop(1, design.accent);
  ctx.fillStyle = nameGradient;
  ctx.font = `500 ${block.nameSize}px ${DISPLAY}`;

  block.nameLines.forEach((line, index) => {
    ctx.fillText(line, block.x, block.nameTop + index * block.nameLineHeight);
  });

  if (block.quoteLines.length > 0) {
    ctx.fillStyle = 'rgba(244, 241, 255, 0.82)';
    ctx.font = `400 ${Math.round(width * 0.031)}px ${BODY}`;
    block.quoteLines.forEach((line, index) => {
      ctx.fillText(line, block.x, block.quoteTop + index * block.quoteLineHeight);
    });
  }

  if (design.showFrame) {
    ctx.textAlign = 'left';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad * 0.55, pad * 0.55, width - pad * 1.1, height - pad * 1.1);
  }
}
