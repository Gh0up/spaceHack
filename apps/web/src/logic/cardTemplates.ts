/**
 * Шаблоны карточек-воспоминаний.
 *
 * Карточка — единственный «визуальный» модуль ТЗ: текст + один кадр,
 * сохранённые как картинка. Шаблоны — дизайн-данные, не логика.
 */

export type CardFormat = 'square' | 'portrait';

export interface CardTemplate {
  id: string;
  name: string;
  /** Три цвета фонового градиента. */
  colors: [string, string, string];
  /** Цвет подписи и мелких деталей. */
  accent: string;
  /** Положение планеты на карточке. */
  planet: 'left' | 'right';
  /** Короткое описание для выбора шаблона. */
  hint: string;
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
    colors: ['#3b1450', '#7b3fb8', '#12061f'],
    accent: '#ffc76b',
    planet: 'right',
    hint: 'тёплый акцент',
  },
  {
    id: 'quiet',
    name: 'Тишина',
    colors: ['#0a1030', '#243a66', '#05070f'],
    accent: '#b8c4ff',
    planet: 'left',
    hint: 'ночная станция',
  },
];

export const templateById = (id: string): CardTemplate =>
  CARD_TEMPLATES.find((template) => template.id === id) ?? CARD_TEMPLATES[0];
