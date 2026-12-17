/**
 * Шаблоны и настройки карточек-воспоминаний.
 *
 * Карточка — единственный «визуальный» модуль ТЗ: текст + один кадр,
 * сохранённые как картинка. Шаблоны — дизайн-данные, не логика.
 * Все цвета — из палитры сайта; фон карточки плоский (tone — доля
 * цвета, смешанного с бумагой), поэтому градиентов нет.
 */

export type CardFormat = 'portrait' | 'square' | 'story';
export type CardLayout = 'classic' | 'top' | 'center' | 'split';
export type PlanetPlacement = 'left' | 'right' | 'none';
export type PhotoMode = 'cover' | 'frame' | 'off';

export interface CardTemplate {
  id: string;
  name: string;
  /** Палитра шаблона: [контур, заливка, акцентная плашка]. */
  colors: [string, string, string];
  /** Цвет подписи и мелких деталей по умолчанию. */
  accent: string;
  /** Положение планеты на карточке по умолчанию. */
  planet: 'left' | 'right';
  /** Короткое описание для выбора шаблона. */
  hint: string;
  /** Плотность заливки: сколько цвета смешать с бумагой (0.2–1). */
  tone: number;
  /** Чистый фон без сетки и планеты — «без шаблона». */
  flat?: boolean;
}

export const CARD_TEMPLATES: CardTemplate[] = [
  {
    id: 'orbit',
    name: 'Орбита',
    colors: ['#2F3E4E', '#7FA6B8', '#F4F6F8'],
    accent: '#2F3E4E',
    planet: 'right',
    hint: 'пыльно-голубой',
    tone: 0.62,
  },
  {
    id: 'signal',
    name: 'Сигнал',
    colors: ['#7FA6B8', '#7FA6B8', '#A8BFAE'],
    accent: '#2F3E4E',
    planet: 'left',
    hint: 'плотный голубой',
    tone: 0.92,
  },
  {
    id: 'dawn',
    name: 'Рассвет',
    colors: ['#D9C7B0', '#D9C7B0', '#7FA6B8'],
    accent: '#2F3E4E',
    planet: 'right',
    hint: 'песочный горизонт',
    tone: 0.88,
  },
  {
    id: 'dust',
    name: 'Пыль',
    colors: ['#A8BFAE', '#A8BFAE', '#F4F6F8'],
    accent: '#2F3E4E',
    planet: 'left',
    hint: 'мятная дымка',
    tone: 0.5,
  },
  {
    id: 'comet',
    name: 'Комета',
    colors: ['#7FA6B8', '#A8BFAE', '#F4F6F8'],
    accent: '#2F3E4E',
    planet: 'right',
    hint: 'холодная бумага',
    tone: 0.3,
  },
  {
    id: 'plain',
    name: 'Без шаблона',
    colors: ['#F4F6F8', '#F4F6F8', '#F4F6F8'],
    accent: '#2F3E4E',
    planet: 'left',
    hint: 'только фон и текст',
    tone: 1,
    flat: true,
  },
  {
    id: 'reef',
    name: 'Риф',
    colors: ['#A8BFAE', '#A8BFAE', '#D9C7B0'],
    accent: '#2F3E4E',
    planet: 'left',
    hint: 'плотный мятный',
    tone: 0.95,
  },
];

/** Палитра акцентов для ручной настройки. */
export const CARD_ACCENTS = ['#2F3E4E', '#7FA6B8', '#A8BFAE', '#D9C7B0'];
export interface CardTextBlock {
  id: string;
  text: string;
  /** Масштаб кегля относительно подписи, 0.6–1.8. */
  scale: number;
}

export interface CardDesign {
  template: CardTemplate;
  format: CardFormat;
  layout: CardLayout;
  /** Акцент: кольцо планеты, ник, рамка. */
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
  /** Общий масштаб текста на карточке, 0.7–1.6. */
  textScale: number;
  /** Дополнительные блоки текста под основной подписью. */
  extraTexts: CardTextBlock[];
}

export function normalizeDesign(input?: Partial<CardDesign> | null): CardDesign {
  const template = input?.template
    ? CARD_TEMPLATES.find((item) => item.id === input.template?.id) ?? CARD_TEMPLATES[0]
    : CARD_TEMPLATES[0];
  const base = defaultDesign(template, input?.format ?? 'portrait');
  const extraTexts = Array.isArray(input?.extraTexts)
    ? input.extraTexts
        .filter((block): block is CardTextBlock => Boolean(block && typeof block.text === 'string'))
        .map((block) => ({
          id: String(block.id || `t-${Math.random().toString(36).slice(2, 8)}`),
          text: block.text.slice(0, 120),
          scale: Number.isFinite(block.scale) ? Math.min(1.8, Math.max(0.6, block.scale)) : 1,
        }))
    : [];
  const textScale = Number.isFinite(input?.textScale) ? (input?.textScale as number) : 1;

  return {
    ...base,
    ...input,
    template,
    extraTexts,
    textScale: Math.min(1.6, Math.max(0.7, textScale)),
  };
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
    veil: 80,
    showLogo: true,
    showQuote: true,
    showFrame: true,
    textX: 0,
    textY: 0,
    textScale: 1,
    extraTexts: [],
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
