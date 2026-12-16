/**
 * Настройки связи с живым FastAPI-бэкендом.
 *
 * Сайт всегда ходит в API: адрес задаётся `VITE_API_URL` (см. `.env.example`),
 * а в локальной разработке на :5173 по умолчанию используется :8000.
 * Переключателя «демо / API» больше нет.
 */

const rawUrl = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').trim();
const rawPrefix = ((import.meta.env.VITE_API_PREFIX as string | undefined) ?? '/api/v1').trim();

/** Локальная разработка: фронт на :5173, бэкенд на :8000 (если .env не задан). */
const devFallbackUrl = ((): string => {
  if (typeof window === 'undefined') return '';
  const { protocol, hostname, port } = window.location;
  if (port === '5173' && (hostname === 'localhost' || hostname === '127.0.0.1')) {
    return `${protocol}//${hostname}:8000`;
  }
  return '';
})();

/** Хост бэкенда без завершающего слэша, например http://localhost:8000. */
export const API_URL = (rawUrl || devFallbackUrl).replace(/\/+$/, '');

/** Префикс API из app/config.py -> api_v1_prefix. */
export const API_PREFIX = `/${rawPrefix.replace(/^\/+|\/+$/g, '')}`;

export const API_BASE = `${API_URL}${API_PREFIX}`;

/** API вообще настроен в сборке. */
export const API_CONFIGURED = Boolean(API_URL);

/**
 * Сайт всегда работает с живым FastAPI: переключателя «демо / API» больше нет,
 * поэтому каждый экран обращается к настоящему бэкенду, а не к заглушкам.
 */
export const isApiMode: boolean = true;

/**
 * Бэкенд отдаёт относительные пути к файлам (/uploads/avatars/x.jpg).
 * Преобразуем их в абсолютные URL.
 */
export function resolveMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (/^(https?:|blob:|data:)/i.test(url)) return url;
  return `${API_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}
