/**
 * Настройки связи с реальным FastAPI-бэкендом (ветка `main`).
 *
 * Демо-режим включён по умолчанию: он не требует сервера и проходит все
 * сценарии дизайна. Чтобы работать с живым API, задайте `VITE_API_URL`
 * (см. `.env.example`) — приложение переключится на настоящие запросы.
 * Переключатель «демо / API» есть на главной странице.
 */

const rawUrl = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').trim();
const rawPrefix = ((import.meta.env.VITE_API_PREFIX as string | undefined) ?? '/api/v1').trim();

/** Хост бэкенда без завершающего слэша, например http://localhost:8000. */
export const API_URL = rawUrl.replace(/\/+$/, '');

/** Префикс API из app/config.py -> api_v1_prefix. */
export const API_PREFIX = `/${rawPrefix.replace(/^\/+|\/+$/g, '')}`;

export const API_BASE = `${API_URL}${API_PREFIX}`;

/** API вообще настроен в сборке. */
export const API_CONFIGURED = Boolean(API_URL);

const MODE_KEY = 'spacehack.apiMode';

/** Выбран ли живой API (по умолчанию да, если задан VITE_API_URL). */
export const isApiMode = ((): boolean => {
  if (!API_CONFIGURED || typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(MODE_KEY) !== 'off';
  } catch {
    return true;
  }
})();

/** Переключить демо/API и перезагрузить страницу. */
export function setApiMode(enabled: boolean): void {
  try {
    window.localStorage.setItem(MODE_KEY, enabled ? 'on' : 'off');
  } catch {
    // приватный режим — молча остаёмся как есть
  }
  window.location.reload();
}

/**
 * Бэкенд отдаёт относительные пути к файлам (/uploads/avatars/x.jpg).
 * Преобразуем их в абсолютные URL.
 */
export function resolveMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (/^(https?:|blob:|data:)/i.test(url)) return url;
  return `${API_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}
