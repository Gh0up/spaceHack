import { memo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { gradients, palette, type ThemeName } from '../../theme/tokens';

/** Детерминированный «шум»: звёзды не пересчитываются между рендерами. */
function noise(i: number) {
  const value = Math.sin(i * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

const STARS = Array.from({ length: 64 }, (_, i) => ({
  left: noise(i * 3 + 1),
  top: noise(i * 3 + 2) * 0.92,
  size: 1 + Math.round(noise(i * 3 + 3) * 1.6),
  opacity: 0.16 + noise(i * 7 + 5) * 0.55,
}));

/** Мягкое свечение из вложенных кругов: радиальных градиентов в RN нет. */
function Glow({
  x,
  y,
  size,
  color,
  alpha,
}: {
  x: number;
  y: number;
  size: number;
  color: string;
  alpha: number;
}) {
  const steps = 8;
  return (
    <View
      style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size }}
    >
      {Array.from({ length: steps }, (_, i) => {
        const diameter = size * (0.18 + 0.82 * (i / (steps - 1)));
        return (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: (size - diameter) / 2,
              top: (size - diameter) / 2,
              width: diameter,
              height: diameter,
              borderRadius: diameter,
              backgroundColor: color,
              opacity: alpha / steps,
            }}
          />
        );
      })}
    </View>
  );
}

/**
 * Фон приложения: тот же «космос», что в вебе (apps/web/src/components/app-shell.css).
 * Слой декоративный: он не перехватывает нажатия и не анимируется.
 */
export const Sky = memo(function Sky({ theme = 'space' }: { theme?: ThemeName }) {
  const { width, height } = useWindowDimensions();

  if (theme === 'quiet') {
    return (
      <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.void }]} pointerEvents="none">
        <Glow x={width * 0.9} y={-height * 0.05} size={width} color={palette.violet} alpha={0.05} />
      </View>
    );
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={gradients.scene as unknown as [string, string, string]}
        start={{ x: 0.16, y: 0 }}
        end={{ x: 0.86, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Glow x={width * 0.88} y={-height * 0.04} size={width * 1.15} color={palette.violetDeep} alpha={0.24} />
      <Glow x={width * 0.02} y={height * 0.06} size={width * 0.9} color={palette.blue} alpha={0.16} />
      <Glow x={width * 0.5} y={height * 1.04} size={width * 0.9} color={palette.cyan} alpha={0.1} />
      {STARS.map((star, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: star.left * width,
            top: star.top * height,
            width: star.size,
            height: star.size,
            borderRadius: star.size,
            backgroundColor: '#FFFFFF',
            opacity: star.opacity,
          }}
        />
      ))}
    </View>
  );
});
