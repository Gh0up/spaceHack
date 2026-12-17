const rawUrl = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').trim();
const rawPrefix = ((import.meta.env.VITE_API_PREFIX as string | undefined) ?? '/api/v1').trim();

const devFallbackUrl = ((): string => {
  if (typeof window === 'undefined') return '';
  const { protocol, hostname, port } = window.location;
  if (port === '5173' && (hostname === 'localhost' || hostname === '127.0.0.1')) {
    return `${protocol}//${hostname}:8000`;
  }
  return '';
})();

export const API_URL = (rawUrl || devFallbackUrl).replace(/\/+$/, '');

export const API_PREFIX = `/${rawPrefix.replace(/^\/+|\/+$/g, '')}`;

export const API_BASE = `${API_URL}${API_PREFIX}`;

export function resolveMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (/^(https?:|blob:|data:)/i.test(url)) return url;
  return `${API_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}
