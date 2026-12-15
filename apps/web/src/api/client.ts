/**
 * Минимальный клиент FastAPI: fetch + Bearer + обновление access-токена.
 *
 * Ошибки приводятся к ApiError со status и detail, чтобы страницы могли
 * показать «почта занята», «неверный пароль» и т. п.
 */

import { API_BASE } from './config';
import { tokenStore } from './tokens';
import type { ApiErrorPayload, TokenPair } from './types';

const TIMEOUT_MS = 15_000;

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  /** JSON-тело. */
  json?: unknown;
  /** multipart-тело. */
  form?: FormData;
  /** Добавлять Bearer-токен (по умолчанию да). */
  auth?: boolean;
  /** Не пытаться обновлять токен при 401. */
  retry?: boolean;
}

function detailOf(payload: unknown): string {
  const data = payload as ApiErrorPayload | null;
  if (!data || !data.detail) return '';
  if (typeof data.detail === 'string') return data.detail;
  return data.detail
    .map((item) => {
      const field = item.loc?.filter((part) => part !== 'body').join('.') ?? '';
      const message = item.msg ?? '';
      return field ? `${field}: ${message}` : message;
    })
    .filter(Boolean)
    .join('; ');
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const controller = new AbortController();
  // Загрузка фото до 5 МБ может идти дольше обычного запроса.
  const timeout = options.form ? 60_000 : TIMEOUT_MS;
  const timer = window.setTimeout(() => controller.abort(), timeout);
  const headers = new Headers();

  if (options.auth !== false) {
    const token = tokenStore.access();
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }

  let body: BodyInit | undefined;
  if (options.form) {
    body = options.form;
  } else if (options.json !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(options.json);
  }

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body,
      signal: controller.signal,
    });
    return response;
  } finally {
    window.clearTimeout(timer);
  }
}

let refreshPromise: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  const refreshToken = tokenStore.refresh();
  if (!refreshToken) return false;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await send('/auth/refresh', {
          method: 'POST',
          json: { refresh_token: refreshToken },
          auth: false,
        });
        if (!response.ok) return false;
        const pair = (await response.json()) as TokenPair;
        tokenStore.save(pair.access_token, pair.refresh_token);
        return true;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await send(path, options);
  } catch {
    throw new ApiError(0, 'Сервер недоступен. Проверьте, запущен ли бэкенд.');
  }

  if (response.status === 401 && options.auth !== false && options.retry !== false) {
    const refreshed = await refreshSession();
    if (refreshed) {
      response = await send(path, { ...options, retry: false });
    } else {
      tokenStore.clear(true);
    }
  }

  if (!response.ok) {
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      // тело не JSON
    }
    throw new ApiError(response.status, detailOf(payload) || `Ошибка ${response.status}`);
  }

  if (response.status === 204) return undefined as T;

  try {
    return (await response.json()) as T;
  } catch {
    return undefined as T;
  }
}

/** Данные-URL → Blob для multipart-загрузки. */
export function dataUrlToBlob(dataUrl: string): Blob {
  const [meta, base64] = dataUrl.split(',');
  const mime = /data:([^;]+)/.exec(meta)?.[1] ?? 'image/jpeg';
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mime });
}
