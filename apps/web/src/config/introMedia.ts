/**
 * Наборы фоновой анимации входа.
 *
 * Ролики лежат в public/media/intro и генерируются скриптом
 * scripts/generate_intro_video.py. Для каждой пропорции — своя композиция,
 * чтобы на телефоне, фолде и планшете не обрезалось главное.
 *
 * fwd — прямой ролик, rev — заранее отрендеренный обратный (браузеры не умеют
 * воспроизводить видео с отрицательной скоростью). Компонент IntroBackdrop
 * переключает их «пинг-понгом»: вперёд → назад → вперёд, без видимого стыка.
 */

export type IntroVariantKey =
  | 'phone-tall'
  | 'phone'
  | 'phone-wide'
  | 'fold'
  | 'tablet-landscape'
  | 'desktop';

export interface IntroVariant {
  key: IntroVariantKey;
  width: number;
  height: number;
  aspect: number;
  poster: string;
  forward: string;
  reverse: string;
}

const base = '/media/intro';

const variant = (key: IntroVariantKey, width: number, height: number): IntroVariant => ({
  key,
  width,
  height,
  aspect: width / height,
  poster: `${base}/${key}.jpg`,
  forward: `${base}/${key}-fwd.mp4`,
  reverse: `${base}/${key}-rev.mp4`,
});

export const INTRO_VARIANTS: Record<IntroVariantKey, IntroVariant> = {
  'phone-tall': variant('phone-tall', 720, 1680),
  phone: variant('phone', 720, 1560),
  'phone-wide': variant('phone-wide', 900, 1440),
  fold: variant('fold', 1024, 1280),
  'tablet-landscape': variant('tablet-landscape', 1280, 960),
  desktop: variant('desktop', 1600, 900),
};

/**
 * Порядок выбора: сначала ориентация и пропорция, затем ширина.
 * object-fit: cover дотягивает кадр, поэтому важна именно композиция.
 */
export function pickIntroVariant(width: number, height: number): IntroVariant {
  const aspect = width / Math.max(height, 1);

  if (aspect < 0.445) return INTRO_VARIANTS['phone-tall'];
  if (aspect < 0.55) return INTRO_VARIANTS.phone;
  if (aspect < 0.75) return INTRO_VARIANTS['phone-wide'];
  if (aspect < 1.05) return INTRO_VARIANTS.fold;
  if (aspect < 1.45) return INTRO_VARIANTS['tablet-landscape'];
  return INTRO_VARIANTS.desktop;
}

export function introVariantForKey(key: IntroVariantKey): IntroVariant {
  return INTRO_VARIANTS[key];
}
