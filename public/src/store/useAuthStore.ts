import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { login as apiLogin, register as apiRegister, getMe } from '../api/endpoints';
import type { User, ApiError } from '../types';

const TOKEN_KEY = 'spacehack_token';

interface AuthState {
  token: string | null;
  user: User | null;
  isLoading: boolean;
  error: string | null;
  setUser: (user: User) => void;        // ← добавить
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  restoreSession: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  user: null,
  isLoading: false,
  error: null,

  setUser: (user) => set({ user }),
  async login(email, password) {
    set({ isLoading: true, error: null });
    try {
      const res = await apiLogin(email, password);
      await SecureStore.setItemAsync(TOKEN_KEY, res.accessToken);
      set({ token: res.accessToken, user: res.user, isLoading: false });
    } catch (e: any) {
      const msg = (e as ApiError)?.detail ?? e?.message ?? 'Ошибка входа';
      set({ isLoading: false, error: msg });
    }
  },

  async register(email, password) {
    set({ isLoading: true, error: null });
    try {
      const res = await apiRegister(email, password);
      await SecureStore.setItemAsync(TOKEN_KEY, res.accessToken);
      set({ token: res.accessToken, user: res.user, isLoading: false });
    } catch (e: any) {
      const msg = (e as ApiError)?.detail ?? e?.message ?? 'Ошибка регистрации';
      set({ isLoading: false, error: msg });
    }
  },

  async logout() {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    set({ token: null, user: null, error: null });
  },

  async restoreSession() {
    set({ isLoading: true });
    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      if (!token) {
        set({ isLoading: false });
        return;
      }
      const user = await getMe();
      set({ token, user, isLoading: false });
    } catch {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      set({ token: null, user: null, isLoading: false });
    }
  },
}));