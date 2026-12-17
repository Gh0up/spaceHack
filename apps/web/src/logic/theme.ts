/**
 * Тема интерфейса: светлая, тёмная и серая.
 *
 * Тема — это набор значений дизайн-токенов (см. styles/tokens.css).
 * Выбор хранится локально и применяется к `<html data-theme="…">` до
 * первого рендера, поэтому перезагрузка не мигает светлым фоном.
 */

export type Theme = 'light' | 'dark' | 'gray';

export const THEME_KEY = 'spacehack.theme';

const THEMES: Theme[] = ['light', 'dark', 'gray'];

export function readTheme(): Theme {
  if (typeof window === 'undefined') return 'light';
  try {
    const stored = window.localStorage.getItem(THEME_KEY);
    if (stored === 'dark' || stored === 'gray' || stored === 'light') return stored;
  } catch {
    // приватный режим — остаёмся на светлой теме
  }
  return 'light';
}

export function applyTheme(theme: Theme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = theme;
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // приватный режим — тема живёт до перезагрузки
  }

  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) {
    meta.content = theme === 'dark' ? '#1B232B' : theme === 'gray' ? '#D9DDE2' : '#F4F6F8';
  }
  const scheme = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (scheme) scheme.content = theme === 'dark' ? 'dark' : 'light';
}

export function initTheme(): void {
  applyTheme(readTheme());
}

export function isTheme(value: string): value is Theme {
  return THEMES.includes(value as Theme);
}
