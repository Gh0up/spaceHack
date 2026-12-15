/**
 * Шаблоны и настройки карточек-воспоминаний.
 *
 * Карточка — единственный «визуальный» модуль ТЗ: текст + один кадр,
 * сохранённые как картинка. Шаблоны — дизайн-данные, не логика.
 */

export type CardFormat = 'portrait' | 'square' | 'story';
export type CardLayout = 'classic' | 'top' | 'center' | 'split';
export type PlanetPlacement = 'left' | 'right' | 'none';
export type PhotoMode = 'cover' | 'frame' | 'off';

export interface CardTemplate {
  id: string;
  name: string;
  /** Три цвета фонового градиента. */
  colors: [string, string, string];
  /** Цвет подписи и мелких деталей по умолчанию. */
  accent: string;
  /** Положение планеты на карточке по умолчанию. */
  planet: 'left' | 'right';
  /** Короткое описание для выбора шаблона. */
  hint: string;
  /** Чистый фон без звёзд и планеты — «без шаблона». */
  flat?: boolean;
}

export const CARD_TEMPLATES: CardTemplate[] = [
  {
    id: 'orbit',
    name: 'Орбита',
    colors: ['#2b1a6e', '#4f2fb8', '#0b0730'],
    accent: '#63e6ff',
    planet: 'right',
    hint: 'фиолетовый закат',
  },
  {
    id: 'signal',
    name: 'Сигнал',
    colors: ['#0b2a5e', '#1f6fd0', '#071426'],
    accent: '#9fe8ff',
    planet: 'left',
    hint: 'голубая глубина',
  },
  {
    id: 'dawn',
    name: 'Рассвет',
    colors: ['#4a1f5e', '#b04a8e', '#180a33'],
    accent: '#ff9ec4',
    planet: 'right',
    hint: 'розовый горизонт',
  },
  {
    id: 'dust',
    name: 'Пыль',
    colors: ['#241a4a', '#5c4a8f', '#100a26'],
    accent: '#b9a6ff',
    planet: 'left',
    hint: 'лиловая туманность',
  },
  {
    id: 'comet',
    name: 'Комета',
    colors: ['#0a1a3d', '#2b4fa0', '#050a1c'],
    accent: '#d6e4ff',
    planet: 'right',
    hint: 'холодный синий',
  },
  {
    id: 'plain',
    name: 'Без шаблона',
    colors: ['#1c1442', '#120c2e', '#070419'],
    accent: '#b9a6ff',
    planet: 'left',
    hint: 'только фон и текст',
    flat: true,
  },
  {
    id: 'reef',
    name: 'Риф',
    colors: ['#123a52', '#1f8faa', '#061a2c'],
    accent: '#7ef0d2',
    planet: 'left',
    hint: 'бирюзовая бездна',
  },
];

/** Палитра акцентов для ручной настройки. */
export const CARD_ACCENTS = ['#63e6ff', '#b9a6ff', '#7ea8ff', '#ff9ec4', '#7ef0d2', '#d6e4ff'];

export interface CardDesign {
  template: CardTemplate;
  format: CardFormat;
  layout: CardLayout;
  /** Акцент: кольца, ник, планета и рамка. */
  accent: string;
  planet: PlanetPlacement;
  /** Масштаб планеты, 0.6–1.4. */
  planetScale: number;
  photoMode: PhotoMode;
  /** Приближение кадра, 1–1.8. */
  photoZoom: number;
  /** Вертикальный фокус кадра, 0–100. */
  photoShift: number;
  /** Затемнение под текст, 0–95. */
  veil: number;
  showLogo: boolean;
  showQuote: boolean;
  /** Тонкая обводка по краю карточки. */
  showFrame: boolean;
  /** Сдвиг текстового блока: -1…1 по ширине и высоте. */
  textX: number;
  textY: number;
}

export function templateById(id: string): CardTemplate {
  return CARD_TEMPLATES.find((item) => item.id === id) ?? CARD_TEMPLATES[0];
}

export function defaultDesign(template: CardTemplate, format: CardFormat = 'portrait'): CardDesign {
  return {
    template,
    format,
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

/** «Сделать ещё»: новый шаблон, раскладка и акцент, данные пользователя остаются. */
export function randomDesign(previous: CardDesign): CardDesign {
  const pick = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

  const others = CARD_TEMPLATES.filter((item) => item.id !== previous.template.id);
  const template = pick(others.length > 0 ? others : CARD_TEMPLATES);
  const layouts: CardLayout[] = ['classic', 'top', 'center', 'split'];
  const nextLayout = pick(layouts.filter((item) => item !== previous.layout));
  const accents = CARD_ACCENTS.filter((item) => item !== previous.accent);

  return {
    ...previous,
    template,
    layout: nextLayout,
    accent: pick(accents.length > 0 ? accents : CARD_ACCENTS),
    planet: pick<PlanetPlacement>(['left', 'right', 'none']),
    planetScale: Number((0.8 + Math.random() * 0.5).toFixed(2)),
    veil: Math.round(70 + Math.random() * 22),
  };
}
