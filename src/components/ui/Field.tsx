import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fonts, palette, radius, spacing } from '../../theme/tokens';

interface Props extends TextInputProps {
  label?: string;
  hint?: string | null;
  error?: string | null;
  /** Пароль: справа появляется кнопка «показать». */
  secure?: boolean;
  right?: string;
}

/** Поле ввода с подписью, подсказкой и ошибкой. */
export function Field({ label, hint, error, secure = false, right, style, ...rest }: Props) {
  const [revealed, setRevealed] = useState(false);

  return (
    <View style={s.wrap}>
      {label || right ? (
        <View style={s.head}>
          {label ? <Text style={s.label}>{label}</Text> : null}
          {right ? <Text style={s.right}>{right}</Text> : null}
        </View>
      ) : null}

      <View style={[s.field, error ? s.fieldError : null]}>
        <TextInput
          {...rest}
          secureTextEntry={secure && !revealed}
          placeholderTextColor={palette.inkFaint}
          style={[s.input, rest.multiline ? s.multiline : null, style]}
        />
        {secure ? (
          <Pressable
            onPress={() => setRevealed((value) => !value)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Скрыть пароль' : 'Показать пароль'}
          >
            <Ionicons
              name={revealed ? 'eye-off-outline' : 'eye-outline'}
              size={18}
              color={palette.inkFaint}
            />
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <Text style={s.error}>{error}</Text>
      ) : hint ? (
        <Text style={s.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 6 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  label: {
    color: palette.inkDim,
    fontFamily: fonts.medium,
    fontSize: 12,
    letterSpacing: 0.2,
  },
  right: { color: palette.inkFaint, fontFamily: fonts.body, fontSize: 11 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: 'rgba(7, 4, 28, 0.6)',
  },
  fieldError: { borderColor: 'rgba(255, 116, 151, 0.55)' },
  input: {
    flex: 1,
    paddingVertical: 12,
    color: palette.ink,
    fontFamily: fonts.body,
    fontSize: 14.5,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  hint: { color: palette.inkFaint, fontFamily: fonts.body, fontSize: 11, lineHeight: 16 },
  error: { color: palette.danger, fontFamily: fonts.body, fontSize: 11.5, lineHeight: 16 },
});
