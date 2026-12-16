import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fonts, palette, radius, spacing } from '../../theme/tokens';

type Tone = 'info' | 'success' | 'danger';

const TONES: Record<Tone, { border: string; bg: string; ink: string; icon: keyof typeof Ionicons.glyphMap }> = {
  info: {
    border: 'rgba(99, 230, 255, 0.3)',
    bg: 'rgba(99, 230, 255, 0.08)',
    ink: palette.cyan,
    icon: 'information-circle-outline',
  },
  success: {
    border: 'rgba(100, 230, 176, 0.32)',
    bg: 'rgba(100, 230, 176, 0.09)',
    ink: palette.success,
    icon: 'checkmark-circle-outline',
  },
  danger: {
    border: 'rgba(255, 116, 151, 0.34)',
    bg: 'rgba(255, 116, 151, 0.09)',
    ink: palette.danger,
    icon: 'alert-circle-outline',
  },
};

/** Пояснение или ошибка: та же роль, что Notice в вебе. */
export function Notice({
  tone = 'info',
  title,
  children,
  action,
}: {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const paint = TONES[tone];
  return (
    <View style={[s.box, { borderColor: paint.border, backgroundColor: paint.bg }]}>
      <Ionicons name={paint.icon} size={17} color={paint.ink} style={s.icon} />
      <View style={s.copy}>
        {title ? <Text style={[s.title, { color: paint.ink }]}>{title}</Text> : null}
        {typeof children === 'string' ? <Text style={s.text}>{children}</Text> : children}
        {action ? <View style={s.action}>{action}</View> : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  box: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderRadius: radius.field,
  },
  icon: { marginTop: 1 },
  copy: { flex: 1, gap: 4 },
  title: { fontFamily: fonts.semibold, fontSize: 12.5 },
  text: { color: palette.inkDim, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18 },
  action: { marginTop: spacing.sm },
});
