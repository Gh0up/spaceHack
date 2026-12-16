/**
 * Дизайн-токены приложения — те же значения, что в вебе (apps/web/src/styles/tokens.css).
 * Один источник правды для цвета, градиентов, радиусов и шрифтов: экраны не
 * придумывают собственные оттенки, поэтому веб и приложение выглядят одинаково.
 */

export const palette = {
  void: '#07041C',
  deep: '#0F0A2E',
  surface: '#16103A',
  raised: '#1D1550',

  line: 'rgba(168, 150, 255, 0.16)',
  lineStrong: 'rgba(168, 150, 255, 0.34)',
  lineCyan: 'rgba(99, 230, 255, 0.45)',

  ink: '#F4F1FF',
  inkDim: '#C3BCE6',
  inkMuted: '#8F88B8',
  inkFaint: '#6F679C',

  violet: '#8B6DFF',
  violetDeep: '#6C4DF6',
  blue: '#4F7CFF',
  cyan: '#63E6FF',
  cyanDeep: '#25B8DD',

  success: '#64E6B0',
  warning: '#FFC76B',
  danger: '#FF7497',

  white: '#FFFFFF',
} as const;

export const gradients = {
  accent: ['#8B6DFF', '#4F7CFF', '#63E6FF'] as const,
  button: ['#7150F8', '#5A6BFB', '#3F9CF5'] as const,
  buttonQuiet: ['rgba(139, 109, 255, 0.22)', 'rgba(79, 124, 255, 0.16)'] as const,
  card: ['rgba(34, 24, 78, 0.94)', 'rgba(18, 12, 46, 0.96)', 'rgba(13, 8, 34, 0.98)'] as const,
  scene: ['#191046', '#0F0A2E', '#07041C'] as const,
  cover: ['#3B2196', '#24307F', '#16103A'] as const,
  planet: ['#C9B8FF', '#8B6DFF', '#4F3AAE'] as const,
  planetCool: ['#A8E9FF', '#63E6FF', '#2A6FB8'] as const,
  quiet: ['#0A0722', '#08051C', '#07041C'] as const,
} as const;

export const radius = {
  card: 24,
  tile: 20,
  field: 14,
  button: 16,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 36,
} as const;

/** Ключи — имена, под которыми шрифты регистрирует expo-font (см. theme/fonts.ts). */
export const fonts = {
  display: 'UnboundedSemibold',
  displayBold: 'UnboundedBold',
  body: 'Manrope',
  medium: 'ManropeMedium',
  semibold: 'ManropeSemibold',
  bold: 'ManropeBold',
} as const;

/** Высота плавающего дока: экраны оставляют снизу столько же места. */
export const DOCK_HEIGHT = 66;
export const DOCK_GAP = 12;

/** Общие пресеты теней: мягкая карточка и акцентная кнопка. */
export const shadows = {
  card: {
    shadowColor: '#040214',
    shadowOpacity: 0.55,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 6,
  },
  button: {
    shadowColor: '#6C4DF6',
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
} as const;

/** Тема «Тишина»: тот же каркас, но без звёзд и лишних свечений. */
export type ThemeName = 'space' | 'quiet';

export function backgroundGradient(theme: ThemeName) {
  return theme === 'quiet' ? gradients.quiet : gradients.scene;
}
