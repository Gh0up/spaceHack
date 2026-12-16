import { getServerUrl } from './server';

const rawPrefix = process.env.EXPO_PUBLIC_API_PREFIX ?? '/api/v1';

/** Префикс API из app/config.py -> api_v1_prefix */
export const API_PREFIX = `/${rawPrefix.replace(/^\/+|\/+$/g, '')}`;

export const API_TIMEOUT = 15000;
/** Загрузка файлов (до 5 МБ) может быть дольше обычного запроса. */
export const API_UPLOAD_TIMEOUT = 60000;

/** Базовый адрес API с учётом сервера, выбранного на экране входа. */
export function apiBaseUrl(): string {
  return `${getServerUrl()}${API_PREFIX}`;
}

/**
 * Бэкенд возвращает относительные пути к файлам (например /uploads/avatars/x.jpg,
 * см. app/services/storage.py). Преобразуем их в абсолютные URL.
 */
export function resolveMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  // Абсолютные URL, локальные файлы (file://, content://) и data-URI не трогаем.
  if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return url;
  return `${getServerUrl()}${url.startsWith('/') ? '' : '/'}${url}`;
}
