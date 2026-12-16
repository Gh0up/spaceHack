import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fonts, palette, radius } from '../../theme/tokens';

export function Chip({
  label,
  active = false,
  onPress,
  icon,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [s.chip, active && s.active, pressed && { opacity: 0.75 }]}
    >
      {icon ? (
        <Ionicons name={icon} size={13} color={active ? palette.cyan : palette.inkMuted} />
      ) : null}
      <Text style={[s.label, active && s.labelActive]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: 'rgba(12, 8, 34, 0.45)',
  },
  active: {
    borderColor: palette.lineCyan,
    backgroundColor: 'rgba(99, 230, 255, 0.1)',
  },
  label: { color: palette.inkMuted, fontFamily: fonts.medium, fontSize: 12 },
  labelActive: { color: palette.cyan },
});
