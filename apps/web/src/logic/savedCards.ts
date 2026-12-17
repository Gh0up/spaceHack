/**
 * Сохранённые карточки.
 *
 * Карточка хранится вместе с полным дизайном, именем, подписью и готовым
 * изображением: при открытии и редактировании пользователь возвращается
 * ровно к тому варианту, который собрал (а не к шаблону по умолчанию).
 */

import { normalizeDesign, type CardDesign } from './cardTemplates';
import { tokenStore } from '../api/tokens';

export interface SavedCard {
  id: string;
  title: string;
  subtitle: string;
  /** Готовое изображение карточки в том виде, как её собрали. */
  image: string;
  /** Исходный кадр для повторного редактирования (необязательно). */
  photo?: string;
  design: CardDesign;
  name: string;
  quote: string;
  createdAt: string;
}

const KEY = 'spacehack.savedCards';
const LIMIT = 40;

let cache: SavedCard[] | null = null;
let cacheKey: string | null = null;

/**
 * У каждого аккаунта своё хранилище. Раньше ключ был общим, поэтому после
 * входа другим пользователем в том же браузере были видны чужие карточки.
 */
function storageKey(): string {
  const user = tokenStore.readUser<{ id?: string }>();
  return `${KEY}:${user?.id ?? 'anonymous'}`;
}

function normalizeCard(value: Partial<SavedCard>): SavedCard | null {
  if (!value || typeof value.image !== 'string' || !value.image) return null;
  const design = normalizeDesign(value.design ?? null);
  return {
    id: String(value.id || `card-${Date.now()}`),
    title: String(value.title || value.name || 'Карточка'),
    subtitle: String(value.subtitle || value.quote || ''),
    image: value.image,
    ...(value.photo ? { photo: value.photo } : {}),
    design,
    name: String(value.name || design.template.name),
    quote: String(value.quote || ''),
    createdAt: String(value.createdAt || new Date().toISOString()),
  };
}

function read(): SavedCard[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(storageKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<SavedCard>[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeCard)
      .filter((card): card is SavedCard => card !== null)
      .slice(0, LIMIT);
  } catch {
    return [];
  }
}

function persist(list: SavedCard[]): void {
  if (typeof window === 'undefined') return;
  const key = storageKey();
  const write = (next: SavedCard[]) => {
    window.localStorage.setItem(key, JSON.stringify(next));
  };
  try {
    write(list);
  } catch {
    // Хранилище переполнилось большими изображениями — оставляем свежие.
    const trimmed = list.slice(0, Math.max(6, Math.floor(list.length / 2)));
    try {
      write(trimmed);
      cache = trimmed;
    } catch {
      cache = list;
    }
  }
}

function all(): SavedCard[] {
  const key = storageKey();
  if (cacheKey !== key) {
    cacheKey = key;
    cache = read();
  }
  return cache ?? [];
}

/** Свежие сверху. */
export function listSavedCards(): SavedCard[] {
  return all().slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getSavedCard(id: string): SavedCard | undefined {
  return all().find((card) => card.id === id);
}

export function addSavedCard(input: Omit<SavedCard, 'id' | 'createdAt'>): SavedCard {
  const card: SavedCard = {
    ...input,
    design: normalizeDesign(input.design),
    id: `card-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  const next = [card, ...all()].slice(0, LIMIT);
  cache = next;
  persist(next);
  return card;
}

export function updateSavedCard(id: string, input: Omit<SavedCard, 'id' | 'createdAt'>): SavedCard | null {
  const existing = all().find((card) => card.id === id);
  if (!existing) return null;
  const updated: SavedCard = {
    ...input,
    design: normalizeDesign(input.design),
    id,
    createdAt: existing.createdAt,
  };
  const next = all().map((card) => (card.id === id ? updated : card));
  cache = next;
  persist(next);
  return updated;
}

export function deleteSavedCard(id: string): void {
  const next = all().filter((card) => card.id !== id);
  cache = next;
  persist(next);
}
