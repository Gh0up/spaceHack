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

/** Демо-сессия: без бэкенда, но с полным набором экранов и настоящим логотипом. */
export const DEMO_TOKEN = 'demo-local';
export const DEMO_USER: User = {
  id: 'u-duchkoff',
  email: 'demo@spacehack.app',
  username: 'duchkoff',
  display_name: 'Захар Дучкофф',
  bio: 'Собираю обломки орбиты в одну ленту. Дизайн, космос и немного кода.',
  avatar_url: null,
  email_confirmed: true,
};

interface AuthState {
  accessToken: string | null;
  user: User | null;
  isDemo: boolean;
  isLoading: boolean;
  isRestoring: boolean;
  error: string | null;

  setUser: (user: User) => void;
  clearError: () => void;
  enterDemo: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, username: string, displayName?: string) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  restoreSession: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  user: null,
  isDemo: false,
  isLoading: false,
  isRestoring: true,
  error: null,

  setUser: (user) => set({ user }),
  clearError: () => set({ error: null }),

  enterDemo() {
    void tokenStorage.setDemo();
    set({
      accessToken: DEMO_TOKEN,
      user: DEMO_USER,
      isDemo: true,
      isLoading: false,
      isRestoring: false,
      error: null,
    });
  },

  async login(email, password) {
    set({ isLoading: true, error: null });
    try {
      const tokens = await apiLogin({ email: email.trim().toLowerCase(), password });
      await tokenStorage.setTokens(tokens.access_token, tokens.refresh_token);
      const user = await getMe();
      set({ accessToken: tokens.access_token, user, isDemo: false, isLoading: false });
    } catch (e) {
      await tokenStorage.clear();
      set({
        accessToken: null,
        user: null,
        isDemo: false,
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
      set({ accessToken: tokens.access_token, user, isDemo: false, isLoading: false });
    } catch (e) {
      await tokenStorage.clear();
      set({
        accessToken: null,
        user: null,
        isDemo: false,
        isLoading: false,
        error: getErrorMessage(e, 'Не удалось зарегистрироваться'),
      });
    }
  },

  async logout() {
    if (get().isDemo) {
      set({ accessToken: null, user: null, isDemo: false, error: null, isLoading: false });
      return;
    }
    const refreshToken = await tokenStorage.getRefresh();
    try {
      if (refreshToken) await apiLogout(refreshToken);
    } catch {
      // Бэкенд может быть недоступен — локальную сессию всё равно сбрасываем.
    }
    await tokenStorage.clear();
    set({ accessToken: null, user: null, isDemo: false, error: null, isLoading: false });
  },

  async logoutAll() {
    if (get().isDemo) {
      set({ accessToken: null, user: null, isDemo: false, error: null, isLoading: false });
      return;
    }
    try {
      await apiLogoutAll();
    } catch {
      // ignore
    }
    await tokenStorage.clear();
    set({ accessToken: null, user: null, isDemo: false, error: null, isLoading: false });
  },

  async restoreSession() {
    set({ isLoading: true, isRestoring: true });
    try {
      const [access, refresh, demo] = await Promise.all([
        tokenStorage.getAccess(),
        tokenStorage.getRefresh(),
        tokenStorage.getDemo(),
      ]);

      if (!access && !refresh) {
        if (demo) {
          set({
            accessToken: DEMO_TOKEN,
            user: DEMO_USER,
            isDemo: true,
            isLoading: false,
            error: null,
          });
          return;
        }
        set({ accessToken: null, user: null, isDemo: false, isLoading: false });
        return;
      }

      // Если access истёк — интерсептор обновит его по refresh-токену.
      const user = await getMe();
      const actualAccess = await tokenStorage.getAccess();
      set({ accessToken: actualAccess, user, isDemo: false, isLoading: false, error: null });
    } catch {
      await tokenStorage.clear();
      set({ accessToken: null, user: null, isDemo: false, isLoading: false });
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
    isDemo: false,
    isLoading: false,
    isRestoring: false,
    error: 'Сессия истекла. Войдите снова.',
  });
});