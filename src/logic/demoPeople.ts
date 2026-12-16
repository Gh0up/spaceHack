/**
 * Демо-экипаж и справочники оформления.
 *
 * Бэкенд пока не умеет друзей, заявки и лайки, поэтому «экипаж» в приложении
 * живёт локально — как и в демо-режиме веба (apps/web/src/logic/socialStub.ts).
 * Посты при этом настоящие: они приходят из API.
 */

export interface DemoPerson {
  id: string;
  username: string;
  name: string;
  bio: string;
  location: string;
  tint: 'violet' | 'blue' | 'cyan' | 'orchid';
}

export const DEMO_PEOPLE: DemoPerson[] = [
  {
    id: 'u-miroslav',
    username: 'miroslav',
    name: 'Мирослав Федечкин',
    bio: 'Бэкенд, FastAPI и PostgreSQL. Люблю, когда всё летает.',
    location: 'Казань',
    tint: 'blue',
  },
  {
    id: 'u-alisa',
    username: 'alisa',
    name: 'Алиса Орлова',
    bio: 'Фотографирую закаты с высоты 400 км. Кофе в невесомости — плохая идея.',
    location: 'Санкт-Петербург',
    tint: 'orchid',
  },
  {
    id: 'u-demo',
    username: 'demo',
    name: 'Демо Пользователь',
    bio: 'Аккаунт для тестов. Можно лайкать и комментировать без последствий.',
    location: 'Орбита',
    tint: 'cyan',
  },
  {
    id: 'u-timur',
    username: 'timur',
    name: 'Тимур Ким',
    bio: 'Пишу про спутники и антенны. Иногда складываю карточки-воспоминания.',
    location: 'Новосибирск',
    tint: 'blue',
  },
  {
    id: 'u-nika',
    username: 'nika',
    name: 'Ника Соколова',
    bio: 'Иллюстратор. Рисую космос плоскими слоями, потому что так честнее.',
    location: 'Екатеринбург',
    tint: 'violet',
  },
  {
    id: 'u-lev',
    username: 'lev',
    name: 'Лев Гринберг',
    bio: 'Собираю плейлисты для долгих перелётов. Без чатов — только лента.',
    location: 'Тбилиси',
    tint: 'cyan',
  },
  {
    id: 'u-margo',
    username: 'margo',
    name: 'Марго Ли',
    bio: 'Тестирую прототип и приношу самые полезные баги.',
    location: 'Алматы',
    tint: 'orchid',
  },
  {
    id: 'u-vera',
    username: 'vera',
    name: 'Вера Панина',
    bio: 'Астрофизик. Считаю орбиты и собираю чужие карточки в подборки.',
    location: 'Москва',
    tint: 'violet',
  },
];

/** Города из веба: выбираем из списка, а не вводим руками. */
export const CITIES = [
  'Москва', 'Санкт-Петербург', 'Новосибирск', 'Екатеринбург', 'Казань', 'Нижний Новгород',
  'Челябинск', 'Самара', 'Омск', 'Ростов-на-Дону', 'Уфа', 'Краснодар', 'Воронеж', 'Пермь',
  'Волгоград', 'Красноярск', 'Саратов', 'Тюмень', 'Тольятти', 'Ижевск', 'Барнаул',
  'Ульяновск', 'Иркутск', 'Хабаровск', 'Ярославль', 'Владивосток', 'Махачкала', 'Томск',
  'Оренбург', 'Кемерово', 'Новокузнецк', 'Рязань', 'Астрахань', 'Пенза', 'Липецк',
  'Киров', 'Тула', 'Калининград', 'Сочи', 'Севастополь', 'Сургут', 'Вологда', 'Орбита',
];

/** Палитра оформления профиля — как CARD_ACCENTS в вебе. */
export const ACCENTS = ['#63E6FF', '#B9A6FF', '#7EA8FF', '#FF9EC4', '#7EF0D2', '#D6E4FF'];

export interface CoverTemplate {
  id: string;
  name: string;
  colors: [string, string, string];
}

/** Обложки профиля повторяют шаблоны карточек, чтобы стиль был сквозным. */
export const COVER_TEMPLATES: CoverTemplate[] = [
  { id: 'orbit', name: 'Орбита', colors: ['#2B1A6E', '#4F2FB8', '#0B0730'] },
  { id: 'signal', name: 'Сигнал', colors: ['#0B2A5E', '#1F6FD0', '#071426'] },
  { id: 'dawn', name: 'Рассвет', colors: ['#4A1F5E', '#B04A8E', '#180A33'] },
  { id: 'dust', name: 'Пыль', colors: ['#241A4A', '#5C4A8F', '#100A26'] },
  { id: 'comet', name: 'Комета', colors: ['#0A1A3D', '#2B4FA0', '#050A1C'] },
  { id: 'rift', name: 'Риф', colors: ['#0B3B3A', '#1F8E86', '#04141A'] },
];

export type CoverSize = 'compact' | 'regular' | 'tall';

export const COVER_SIZES: { key: CoverSize; label: string; height: number }[] = [
  { key: 'compact', label: 'Компакт', height: 210 },
  { key: 'regular', label: 'Обычная', height: 270 },
  { key: 'tall', label: 'Высокая', height: 340 },
];

export const TINTS: Record<DemoPerson['tint'], [string, string]> = {
  violet: ['#8B6DFF', '#4F2FB8'],
  blue: ['#4F7CFF', '#2A4FB8'],
  cyan: ['#63E6FF', '#25B8DD'],
  orchid: ['#FF9EC4', '#B04A8E'],
};

/** Полупрозрачный цвет из hex — для мягких свечений и подложек. */
export function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const value = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function personById(id: string): DemoPerson | undefined {
  return DEMO_PEOPLE.find((person) => person.id === id);
}

/** Первые буквы имени: «Захар Дучкофф» → «ЗД». */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('') || '?';
}
