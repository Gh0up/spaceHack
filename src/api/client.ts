import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type { TokenPair } from '../types';
import { notifyUnauthorized } from './authEvents';
import { API_PREFIX, API_TIMEOUT } from './config';
import { getServerUrl } from './server';
import { normalizeApiError } from './errors';
import { tokenStorage } from './tokens';

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

export const client = axios.create({
  timeout: API_TIMEOUT,
});

let refreshPromise: Promise<string> | null = null;

/**
 * Обновление access-токена по refresh-токену (POST /auth/refresh).
 * Запрос идёт через «чистый» axios, чтобы не зациклить интерсепторы.
 */
async function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const refreshToken = await tokenStorage.getRefresh();
      if (!refreshToken) throw new Error('Нет refresh-токена');

      const { data } = await axios.post<TokenPair>(
        `${getServerUrl()}${API_PREFIX}/auth/refresh`,
        { refresh_token: refreshToken },
        { timeout: API_TIMEOUT },
      );

      await tokenStorage.setTokens(data.access_token, data.refresh_token);
      return data.access_token;
    })().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

client.interceptors.request.use(async (config) => {
  // Адрес берём на каждый запрос: его можно сменить на экране входа.
  config.baseURL = `${getServerUrl()}${API_PREFIX}`;
  const token = await tokenStorage.getAccess();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

client.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetriableConfig | undefined;
    const status = error.response?.status;
    const url = config?.url ?? '';
    const isAuthEndpoint =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh');

    if (status === 401 && config && !config._retry && !isAuthEndpoint) {
      config._retry = true;
      try {
        const token = await refreshAccessToken();
        config.headers.Authorization = `Bearer ${token}`;
        return client(config);
      } catch {
        await tokenStorage.clear();
        notifyUnauthorized();
      }
    }

    return Promise.reject(normalizeApiError(error));
  },
);
