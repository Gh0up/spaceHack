import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'spacehack.serverUrl';
const DEFAULT_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000').replace(/\/+$/, '');

let current = DEFAULT_URL;

/**
 * Адрес сервера можно менять прямо в приложении: для теста на телефоне
 * вводится IP компьютера в локальной сети (например 192.168.0.5:8000).
 */
export function normalizeServerUrl(value: string): string | null {
  const trimmed = value.trim().replace(/\/+$/, '');
  if (!trimmed) return null;

  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;

  try {
    const url = new URL(withScheme);
    if (!url.hostname || !url.hostname.includes('.') && url.hostname !== 'localhost') {
      // Разрешаем localhost и IPv4/IPv6-хосты, но не случайный текст.
      if (!/^[a-z0-9.-]+$/i.test(url.hostname)) return null;
    }
    return `${url.protocol}//${url.host}`;
  } catch {
    return null;
  }
}

export function getServerUrl(): string {
  return current;
}

/** Подтягиваем сохранённый адрес при старте приложения. */
export async function initServerUrl(): Promise<string> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    const normalized = stored ? normalizeServerUrl(stored) : null;
    if (normalized) current = normalized;
  } catch {
    // хранилище недоступно — остаёмся на адресе по умолчанию
  }
  return current;
}

export async function saveServerUrl(value: string): Promise<string> {
  const normalized = normalizeServerUrl(value);
  if (!normalized) throw new Error('Адрес должен выглядеть как 192.168.0.5:8000');
  current = normalized;
  try {
    await AsyncStorage.setItem(STORAGE_KEY, normalized);
  } catch {
    // приватный режим — адрес живёт до перезапуска
  }
  return normalized;
}

export interface ServerHealth {
  ok: boolean;
  db: string | null;
  detail: string;
}

/** Проверка связи и базы: GET /health на выбранном сервере. */
export async function pingServer(value?: string): Promise<ServerHealth> {
  const base = value ? normalizeServerUrl(value) : current;
  if (!base) return { ok: false, db: null, detail: 'Некорректный адрес сервера.' };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(`${base}/health`, { signal: controller.signal });
    if (!response.ok) {
      return {
        ok: false,
        db: null,
        detail: `Сервер ответил ${response.status}. Проверьте адрес и порт.`,
      };
    }

    const data = (await response.json().catch(() => ({}))) as {
      status?: string;
      db?: string;
    };

    const db = typeof data.db === 'string' ? data.db : null;
    if (data.status === 'degraded' || db === 'down') {
      return { ok: false, db, detail: 'API работает, но база данных не отвечает.' };
    }

    return {
      ok: true,
      db,
      detail: db ? `Сервер и БД отвечают (${db}).` : 'Сервер отвечает.',
    };
  } catch {
    return {
      ok: false,
      db: null,
      detail: 'Нет связи. Телефон и компьютер должны быть в одной Wi-Fi.',
    };
  } finally {
    clearTimeout(timer);
  }
}
