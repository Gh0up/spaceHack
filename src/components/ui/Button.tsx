import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { fonts, gradients, palette, radius } from '../../theme/tokens';

type Variant = 'primary' | 'ghost' | 'quiet';
type Size = 'sm' | 'md' | 'lg';

interface Props {
  title?: string;
  children?: ReactNode;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  wide?: boolean;
  style?: StyleProp<ViewStyle>;
}

const SIZES: Record<Size, { h: number; px: number; font: number; gap: number }> = {
  sm: { h: 36, px: 14, font: 12.5, gap: 6 },
  md: { h: 44, px: 18, font: 13.5, gap: 8 },
  lg: { h: 52, px: 22, font: 14.5, gap: 9 },
};

/** Кнопка в стиле веба: градиентная основная и две спокойные. */
export function Button({
  title,
  children,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  wide = false,
  style,
}: Props) {
  const metric = SIZES[size];
  const inactive = disabled || loading;
  const text = title ?? (typeof children === 'string' ? children : undefined);

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        s.base,
        {
          height: metric.h,
          paddingHorizontal: metric.px,
          borderRadius: radius.button,
          gap: metric.gap,
        },
        variant === 'ghost' && s.ghost,
        variant === 'quiet' && s.quiet,
        wide && s.wide,
        pressed && !inactive && s.pressed,
        inactive && s.disabled,
        style,
      ]}
    >
      {variant === 'primary' ? (
        <LinearGradient
          colors={gradients.button as unknown as [string, string, string]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      {loading ? (
        <ActivityIndicator size="small" color={variant === 'primary' ? '#FFFFFF' : palette.ink} />
      ) : (
        <View style={s.content}>
          {icon ? (
            <Ionicons
              name={icon}
              size={Math.round(metric.font) + 3}
              color={variant === 'primary' ? '#FFFFFF' : palette.inkDim}
            />
          ) : null}
          {text ? (
            <Text
              numberOfLines={1}
              style={[
                s.label,
                { fontSize: metric.font },
                variant === 'primary' ? s.labelPrimary : s.labelQuiet,
              ]}
            >
              {text}
            </Text>
          ) : (
            children
          )}
        </View>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  ghost: { borderColor: palette.line, backgroundColor: 'rgba(12, 8, 34, 0.4)' },
  quiet: { borderColor: palette.lineStrong, backgroundColor: 'rgba(139, 109, 255, 0.14)' },
  wide: { alignSelf: 'stretch', flex: 1 },
  pressed: { opacity: 0.82 },
  disabled: { opacity: 0.45 },
  content: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontFamily: fonts.semibold },
  labelPrimary: { color: '#FFFFFF' },
  labelQuiet: { color: palette.inkDim },
});
