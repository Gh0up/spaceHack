import { create } from 'zustand';
import { setUnauthorizedHandler } from '../api/authEvents';
import {
  getMe,
  login as apiLogin,
  logout as apiLogout,
  logoutAll as apiLogoutAll,
  register as apiRegister,
} from '../api/endpoints';
import { getErrorMessage } from '../api/errors';
import { tokenStorage } from '../api/tokens';
import type { User } from '../types';

interface AuthState {
  accessToken: string | null;
  user: User | null;
  isLoading: boolean;
  isRestoring: boolean;
  error: string | null;

  setUser: (user: User) => void;
  clearError: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, username: string, displayName?: string) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  restoreSession: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  isLoading: false,
  isRestoring: true,
  error: null,

  setUser: (user) => set({ user }),
  clearError: () => set({ error: null }),

  async login(email, password) {
    set({ isLoading: true, error: null });
    try {
      const tokens = await apiLogin({ email: email.trim().toLowerCase(), password });
      await tokenStorage.setTokens(tokens.access_token, tokens.refresh_token);
      const user = await getMe();
      set({ accessToken: tokens.access_token, user, isLoading: false });
    } catch (e) {
      await tokenStorage.clear();
      set({
        accessToken: null,
        user: null,
        isLoading: false,
        error: getErrorMessage(e, 'Не удалось войти'),
      });
    }
  },

  async register(email, password, username, displayName) {
    set({ isLoading: true, error: null });
    const normalizedEmail = email.trim().toLowerCase();
    try {
      await apiRegister({
        email: normalizedEmail,
        password,
        username: username.trim(),
        ...(displayName?.trim() ? { display_name: displayName.trim() } : {}),
      });

      // POST /auth/register не возвращает токены — сразу выполняем вход.
      const tokens = await apiLogin({ email: normalizedEmail, password });
      await tokenStorage.setTokens(tokens.access_token, tokens.refresh_token);
      const user = await getMe();
      set({ accessToken: tokens.access_token, user, isLoading: false });
    } catch (e) {
      await tokenStorage.clear();
      set({
        accessToken: null,
        user: null,
        isLoading: false,
        error: getErrorMessage(e, 'Не удалось зарегистрироваться'),
      });
    }
  },

  async logout() {
    const refreshToken = await tokenStorage.getRefresh();
    try {
      if (refreshToken) await apiLogout(refreshToken);
    } catch {
      // Бэкенд может быть недоступен — локальную сессию всё равно сбрасываем.
    }
    await tokenStorage.clear();
    set({ accessToken: null, user: null, error: null, isLoading: false });
  },

  async logoutAll() {
    try {
      await apiLogoutAll();
    } catch {
      // ignore
    }
    await tokenStorage.clear();
    set({ accessToken: null, user: null, error: null, isLoading: false });
  },

  async restoreSession() {
    set({ isLoading: true, isRestoring: true });
    try {
      const [access, refresh] = await Promise.all([
        tokenStorage.getAccess(),
        tokenStorage.getRefresh(),
      ]);

      if (!access && !refresh) {
        set({ accessToken: null, user: null, isLoading: false });
        return;
      }

      // Если access истёк — интерсептор обновит его по refresh-токену.
      const user = await getMe();
      const actualAccess = await tokenStorage.getAccess();
      set({ accessToken: actualAccess, user, isLoading: false, error: null });
    } catch {
      await tokenStorage.clear();
      set({ accessToken: null, user: null, isLoading: false });
    } finally {
      set({ isRestoring: false });
    }
  },

  async refreshUser() {
    try {
      const user = await getMe();
      set({ user });
    } catch {
      // ошибку обрабатывает интерсептор / restoreSession
    }
  },
}));

// Refresh-токен не сработал — сбрасываем сессию и показываем экран входа.
setUnauthorizedHandler(() => {
  useAuthStore.setState({
    accessToken: null,
    user: null,
    isLoading: false,
    isRestoring: false,
    error: 'Сессия истекла. Войдите снова.',
  });
});