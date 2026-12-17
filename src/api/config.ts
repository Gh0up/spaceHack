import { getServerUrl } from './server';

const rawPrefix = process.env.EXPO_PUBLIC_API_PREFIX ?? '/api/v1';

export const API_PREFIX = `/${rawPrefix.replace(/^\/+|\/+$/g, '')}`;

export const API_TIMEOUT = 15000;
export const API_UPLOAD_TIMEOUT = 60000;

export function apiBaseUrl(): string {
  return `${getServerUrl()}${API_PREFIX}`;
}

export function resolveMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (/^https?:\/\//i.test(url)) return url;
  return `${getServerUrl()}${url.startsWith('/') ? '' : '/'}${url}`;
}
