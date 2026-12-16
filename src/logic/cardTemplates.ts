/**
 * Шаблоны карточек-воспоминаний — те же дизайн-данные, что в вебе
 * (apps/web/src/logic/cardTemplates.ts). Логика рендера живёт в компоненте.
 */

export type CardFormat = 'portrait' | 'square' | 'story';
export type CardLayout = 'classic' | 'top' | 'center' | 'split';
export type PlanetPlacement = 'left' | 'right' | 'none';
export type PhotoMode = 'cover' | 'frame' | 'off';

export interface CardTemplate {
  id: string;
  name: string;
  colors: [string, string, string];
  accent: string;
  planet: 'left' | 'right';
  hint: string;
  flat?: boolean;
}

export const CARD_TEMPLATES: CardTemplate[] = [
  { id: 'orbit', name: 'Орбита', colors: ['#2B1A6E', '#4F2FB8', '#0B0730'], accent: '#63E6FF', planet: 'right', hint: 'фиолетовый закат' },
  { id: 'signal', name: 'Сигнал', colors: ['#0B2A5E', '#1F6FD0', '#071426'], accent: '#9FE8FF', planet: 'left', hint: 'голубая глубина' },
  { id: 'dawn', name: 'Рассвет', colors: ['#4A1F5E', '#B04A8E', '#180A33'], accent: '#FF9EC4', planet: 'right', hint: 'розовый горизонт' },
  { id: 'dust', name: 'Пыль', colors: ['#241A4A', '#5C4A8F', '#100A26'], accent: '#B9A6FF', planet: 'left', hint: 'лиловая туманность' },
  { id: 'comet', name: 'Комета', colors: ['#0A1A3D', '#2B4FA0', '#050A1C'], accent: '#D6E4FF', planet: 'right', hint: 'холодный синий' },
  { id: 'plain', name: 'Без шаблона', colors: ['#1C1442', '#120C2E', '#070419'], accent: '#B9A6FF', planet: 'left', hint: 'только фон и текст', flat: true },
  { id: 'reef', name: 'Риф', colors: ['#123A52', '#1F8FAA', '#061A2C'], accent: '#7EF0D2', planet: 'left', hint: 'бирюзовая бездна' },
];

export const CARD_ACCENTS = ['#63E6FF', '#B9A6FF', '#7EA8FF', '#FF9EC4', '#7EF0D2', '#D6E4FF'];

export const CARD_FORMATS: { key: CardFormat; label: string; hint: string; ratio: number }[] = [
  { key: 'portrait', label: '4:5', hint: '1080 × 1350', ratio: 1350 / 1080 },
  { key: 'square', label: '1:1', hint: '1080 × 1080', ratio: 1 },
  { key: 'story', label: '9:16', hint: '1080 × 1920', ratio: 1920 / 1080 },
];

export const CARD_LAYOUTS: { key: CardLayout; label: string; hint: string }[] = [
  { key: 'classic', label: 'Классика', hint: 'текст снизу' },
  { key: 'top', label: 'Сверху', hint: 'заголовок над планетой' },
  { key: 'center', label: 'Центр', hint: 'текст по центру' },
  { key: 'split', label: 'Разделённая', hint: 'имя сверху, подпись снизу' },
];

export const CARD_PLANETS: { key: PlanetPlacement; label: string }[] = [
  { key: 'left', label: 'Слева' },
  { key: 'right', label: 'Справа' },
  { key: 'none', label: 'Нет' },
];

export const PHOTO_MODES: { key: PhotoMode; label: string; hint: string }[] = [
  { key: 'cover', label: 'Фон', hint: 'фото на всю карточку' },
  { key: 'frame', label: 'Рамка', hint: 'кадр-полароид в углу' },
  { key: 'off', label: 'Без фото', hint: 'только сцена шаблона' },
];

export interface CardDesign {
  template: CardTemplate;
  format: CardFormat;
  layout: CardLayout;
  accent: string;
  planet: PlanetPlacement;
  planetScale: number;
  photoMode: PhotoMode;
  photoZoom: number;
  photoShift: number;
  veil: number;
  showLogo: boolean;
  showQuote: boolean;
  showFrame: boolean;
  textX: number;
  textY: number;
}

export function templateById(id: string): CardTemplate {
  return CARD_TEMPLATES.find((item) => item.id === id) ?? CARD_TEMPLATES[0];
}

export function defaultDesign(template: CardTemplate = CARD_TEMPLATES[0]): CardDesign {
  return {
    template,
    format: 'portrait',
    layout: 'classic',
    accent: template.accent,
    planet: template.planet,
    planetScale: 1,
    photoMode: 'cover',
    photoZoom: 1,
    photoShift: 50,
    veil: 82,
    showLogo: true,
    showQuote: true,
    showFrame: true,
    textX: 0,
    textY: 0,
  };
}

/** «Другой вариант»: новый шаблон, раскладка и акцент, данные остаются. */
export function randomDesign(previous: CardDesign): CardDesign {
  const pick = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)];
  const others = CARD_TEMPLATES.filter((item) => item.id !== previous.template.id);
  const template = pick(others.length > 0 ? others : CARD_TEMPLATES);
  const layouts: CardLayout[] = ['classic', 'top', 'center', 'split'];
  return {
    ...previous,
    template,
    layout: pick(layouts.filter((item) => item !== previous.layout)),
    accent: pick(CARD_ACCENTS.filter((item) => item !== previous.accent)),
    planet: pick<PlanetPlacement>(['left', 'right', 'none']),
    planetScale: Number((0.8 + Math.random() * 0.5).toFixed(2)),
    veil: Math.round(70 + Math.random() * 22),
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((char) => char + char).join('') : clean;
  const value = Number.parseInt(full, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
