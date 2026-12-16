import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts, palette, radius, spacing } from '../../theme/tokens';

/** Строка-переключатель: приватность, двухфакторка и прочие настройки. */
export function SwitchRow({
  value,
  onToggle,
  title,
  hint,
  disabled = false,
}: {
  value: boolean;
  onToggle: () => void;
  title: string;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onToggle}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      style={({ pressed }) => [s.row, value && s.rowOn, pressed && !disabled && { opacity: 0.85 }]}
    >
      <View style={[s.track, value && s.trackOn]}>
        <View style={[s.knob, value && s.knobOn]} />
      </View>
      <View style={s.copy}>
        <Text style={s.title}>{title}</Text>
        {hint ? <Text style={s.hint}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: 'rgba(12, 8, 34, 0.45)',
  },
  rowOn: { borderColor: 'rgba(99, 230, 255, 0.32)', backgroundColor: 'rgba(99, 230, 255, 0.06)' },
  track: {
    width: 42,
    height: 24,
    borderRadius: 12,
    padding: 3,
    backgroundColor: 'rgba(168, 150, 255, 0.2)',
    justifyContent: 'center',
  },
  trackOn: { backgroundColor: 'rgba(99, 230, 255, 0.55)' },
  knob: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#CFC8EE' },
  knobOn: { alignSelf: 'flex-end', backgroundColor: '#06222B' },
  copy: { flex: 1, gap: 3 },
  title: { color: palette.ink, fontFamily: fonts.semibold, fontSize: 13 },
  hint: { color: palette.inkMuted, fontFamily: fonts.body, fontSize: 11.5, lineHeight: 17 },
});
