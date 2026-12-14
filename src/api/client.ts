import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { API_URL, API_TIMEOUT } from './config';
import type { ApiError } from '../types';

const TOKEN_KEY = 'spacehack_token';

export const tokenStorage = {
  get: () => SecureStore.getItemAsync(TOKEN_KEY),
  set: (t: string) => SecureStore.setItemAsync(TOKEN_KEY, t),
  clear: () => SecureStore.deleteItemAsync(TOKEN_KEY),
};

export const client = axios.create({ baseURL: API_URL, timeout: API_TIMEOUT });

client.interceptors.request.use(async (config) => {
  const token = await tokenStorage.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

client.interceptors.response.use(
  (r) => r,
  (e) => {
    const detail = e?.response?.data?.detail;
    const message = typeof detail === 'string' ? detail : e.message || 'Network error';
    return Promise.reject({
      detail: message,
      status: e?.response?.status,
    } as ApiError);
  },
);