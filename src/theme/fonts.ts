import { useFonts } from 'expo-font';

/**
 * Шрифты веба: Unbounded для заголовков и Manrope для текста (см. tokens.css).
 * Файлы лежат в assets/fonts статическими начертаниями — так Android не теряет
 * вес при использовании переменных шрифтов.
 */
export const fontAssets = {
  UnboundedSemibold: require('../../assets/fonts/Unbounded-600.ttf'),
  UnboundedBold: require('../../assets/fonts/Unbounded-700.ttf'),
  Manrope: require('../../assets/fonts/Manrope-400.ttf'),
  ManropeMedium: require('../../assets/fonts/Manrope-500.ttf'),
  ManropeSemibold: require('../../assets/fonts/Manrope-600.ttf'),
  ManropeBold: require('../../assets/fonts/Manrope-700.ttf'),
};

export function useAppFonts() {
  const [loaded, error] = useFonts(fontAssets);
  return { loaded: loaded || Boolean(error), error };
}
