/** Хранилище токенов и кэша текущего пользователя (localStorage). */

const ACCESS_KEY = 'spacehack.accessToken';
const REFRESH_KEY = 'spacehack.refreshToken';
const USER_KEY = 'spacehack.currentUser';

export const SESSION_EXPIRED_EVENT = 'spacehack:sessionExpired';

const read = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string): void => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // приватный режим — сессия проживёт до перезагрузки
  }
};

const remove = (key: string): void => {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
};

export const tokenStore = {
  access: () => read(ACCESS_KEY),
  refresh: () => read(REFRESH_KEY),
  hasSession: () => Boolean(read(ACCESS_KEY) || read(REFRESH_KEY)),

  save(access: string, refresh: string): void {
    write(ACCESS_KEY, access);
    write(REFRESH_KEY, refresh);
  },

  clear(notify = false): void {
    remove(ACCESS_KEY);
    remove(REFRESH_KEY);
    remove(USER_KEY);
    if (notify) window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  },

  readUser<T>(): T | null {
    const raw = read(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },

  saveUser(user: unknown): void {
    write(USER_KEY, JSON.stringify(user));
  },
};
