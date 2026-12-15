/**
 * Рендер карточки-воспоминания в canvas.
 *
 * Одна и та же функция рисует превью и файл для скачивания: превью —
 * это тот же canvas, уменьшенный через CSS, поэтому картинка совпадает
 * с тем, что уйдёт пользователю.
 */

import type { CardFormat, CardTemplate } from './cardTemplates';

export interface CardContent {
  name: string;
  username: string;
  quote: string;
}

export interface CardOptions extends CardContent {
  template: CardTemplate;
  format: CardFormat;
  /** Необязательный кадр: если есть — становится фоном карточки. */
  photo?: HTMLImageElement | null;
}

const DISPLAY = "'Unbounded', 'Manrope', sans-serif";
const BODY = "'Manrope', system-ui, sans-serif";

export function cardSize(format: CardFormat): { width: number; height: number } {
  return format === 'portrait' ? { width: 1080, height: 1350 } : { width: 1080, height: 1080 };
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

function drawPlanet(
  ctx: CanvasRenderingContext2D,
  template: CardTemplate,
  width: number,
  height: number,
  format: CardFormat,
): void {
  const radius = width * (format === 'portrait' ? 0.235 : 0.26);
  const cx = template.planet === 'right' ? width * 0.83 : width * 0.17;
  const cy = height * (format === 'portrait' ? 0.27 : 0.29);

  const glow = ctx.createRadialGradient(cx, cy, radius * 0.5, cx, cy, radius * 2.1);
  glow.addColorStop(0, rgba(template.accent, 0.22));
  glow.addColorStop(1, rgba(template.accent, 0));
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

  ctx.strokeStyle = rgba(template.accent, 0.75);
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
    const y = next() * height * 0.72;
    const size = next() * 2.6 + 0.6;
    const alpha = next() * 0.55 + 0.2;
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawCard(canvas: HTMLCanvasElement, options: CardOptions): void {
  const { width, height } = cardSize(options.format);
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { template, format, photo } = options;
  const pad = width * 0.064;
  const seed = hash(`${template.id}:${options.username}`);

  if (photo) {
    // Кадр на всю карточку: object-fit: cover, затем затемнение под текст.
    const scale = Math.max(width / photo.width, height / photo.height);
    const drawWidth = photo.width * scale;
    const drawHeight = photo.height * scale;
    ctx.drawImage(photo, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);

    const tint = ctx.createLinearGradient(0, 0, width * 0.4, height);
    tint.addColorStop(0, rgba(template.colors[0], 0.35));
    tint.addColorStop(1, rgba(template.colors[2], 0.5));
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, width, height);
  } else {
    // Фон.
    const background = ctx.createLinearGradient(0, 0, width * 0.55, height);
    background.addColorStop(0, template.colors[0]);
    background.addColorStop(0.52, template.colors[1]);
    background.addColorStop(1, template.colors[2]);
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    // Мягкие пятна туманности.
    const nebula = ctx.createRadialGradient(
      width * 0.18,
      height * 0.14,
      0,
      width * 0.18,
      height * 0.14,
      width * 0.7,
    );
    nebula.addColorStop(0, rgba(template.accent, 0.16));
    nebula.addColorStop(1, rgba(template.accent, 0));
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, width, height);

    drawStars(ctx, width, height, seed, 120);
    drawPlanet(ctx, template, width, height, format);
  }

  // Затемнение снизу, чтобы текст читался на любом шаблоне.
  const veil = ctx.createLinearGradient(0, height * 0.42, 0, height);
  veil.addColorStop(0, 'rgba(6, 4, 20, 0)');
  veil.addColorStop(1, 'rgba(6, 4, 20, 0.82)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, width, height);

  // Тонкая орбита в нижней части — заполняет пустоту и держит стиль.
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(width * 0.72, height * 0.86, width * 0.5, width * 0.14, -0.22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Логотип.
  const logoX = pad;
  const logoY = pad + 12;
  const logoR = 15;
  ctx.strokeStyle = rgba(template.accent, 0.9);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(logoX, logoY, logoR * 2.1, logoR * 0.72, -0.3, 0, Math.PI * 2);
  ctx.stroke();

  const ball = ctx.createLinearGradient(logoX - logoR, logoY - logoR, logoX + logoR, logoY + logoR);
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

  // Имя: подбираем размер так, чтобы влезло в две строки.
  const maxTextWidth = width - pad * 2;
  let nameSize = Math.round(width * (format === 'portrait' ? 0.082 : 0.09));
  let nameLines: string[] = [];
  const name = options.name.trim() || 'Без имени';

  for (let attempt = 0; attempt < 10; attempt += 1) {
    ctx.font = `500 ${nameSize}px ${DISPLAY}`;
    nameLines = wrapLines(ctx, name, maxTextWidth, 2);
    if (nameLines.length <= 1) break;
    nameSize = Math.round(nameSize * 0.9);
  }

  const nameTop = height * (format === 'portrait' ? 0.585 : 0.575);
  const nameLineHeight = nameSize * 1.12;
  ctx.textBaseline = 'alphabetic';

  const nameGradient = ctx.createLinearGradient(pad, 0, pad + maxTextWidth * 0.9, 0);
  nameGradient.addColorStop(0, '#ffffff');
  nameGradient.addColorStop(0.62, '#e4dcff');
  nameGradient.addColorStop(1, template.accent);
  ctx.fillStyle = nameGradient;

  nameLines.forEach((line, index) => {
    ctx.fillText(line, pad, nameTop + index * nameLineHeight);
  });

  let cursorY = nameTop + (nameLines.length - 1) * nameLineHeight;

  // @username.
  cursorY += nameSize * 0.72;
  ctx.fillStyle = rgba(template.accent, 0.95);
  ctx.font = `500 ${Math.round(width * 0.032)}px ${BODY}`;
  ctx.fillText(`@${options.username || 'spacehack'}`, pad, cursorY);

  // Подпись.
  const quote = options.quote.trim();
  if (quote) {
    cursorY += width * 0.055;
    ctx.fillStyle = 'rgba(244, 241, 255, 0.8)';
    ctx.font = `400 ${Math.round(width * 0.031)}px ${BODY}`;
    const quoteLines = wrapLines(ctx, quote, maxTextWidth * 0.92, format === 'portrait' ? 3 : 2);
    const quoteLineHeight = width * 0.045;
    quoteLines.forEach((line, index) => {
      ctx.fillText(line, pad, cursorY + index * quoteLineHeight);
    });
  }

  // Рамка и подпись снизу.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad * 0.55, pad * 0.55, width - pad * 1.1, height - pad * 1.1);

  ctx.fillStyle = 'rgba(196, 188, 230, 0.7)';
  ctx.font = `500 ${Math.round(width * 0.02)}px ${BODY}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('КАРТОЧКА-ВОСПОМИНАНИЕ', pad, height - pad * 0.86);
  ctx.textAlign = 'right';
  const stamp = new Date()
    .toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
    .toUpperCase();
  ctx.fillText(stamp, width - pad, height - pad * 0.86);
  ctx.textAlign = 'left';
}
