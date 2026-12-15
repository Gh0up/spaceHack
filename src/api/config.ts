const rawUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';
const rawPrefix = process.env.EXPO_PUBLIC_API_PREFIX ?? '/api/v1';

/** Хост бэкенда без завершающего слэша, например http://192.168.0.2:8000 */
export const API_URL = rawUrl.replace(/\/+$/, '');

/** Префикс API из app/config.py -> api_v1_prefix */
export const API_PREFIX = `/${rawPrefix.replace(/^\/+|\/+$/g, '')}`;

export const API_TIMEOUT = 15000;
/** Загрузка файлов (до 5 МБ) может быть дольше обычного запроса. */
export const API_UPLOAD_TIMEOUT = 60000;

/**
 * Бэкенд возвращает относительные пути к файлам (например /uploads/avatars/x.jpg,
 * см. app/services/storage.py). Преобразуем их в абсолютные URL.
 */
export function resolveMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}