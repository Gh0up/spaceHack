import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts, palette, spacing } from '../../theme/tokens';

interface Props {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  /** Высокий лист: не прячем содержимое за клавиатурой. */
  scroll?: boolean;
}

/** Нижний лист с затемнением: модалки редактора, безопасности и выбора города. */
export function Sheet({ visible, onClose, title, subtitle, children, scroll = true }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={s.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Закрыть" />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={s.keyboard}
          pointerEvents="box-none"
        >
          <View style={[s.panel, { paddingBottom: Math.max(insets.bottom, 14) }]}>
            <View style={s.handle} />
            <View style={s.head}>
              <View style={s.headCopy}>
                <Text style={s.title}>{title}</Text>
                {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
              </View>
              <Pressable onPress={onClose} style={s.close} hitSlop={10} accessibilityLabel="Закрыть">
                <Ionicons name="close" size={17} color={palette.inkDim} />
              </Pressable>
            </View>

            {scroll ? (
              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={s.body}
              >
                {children}
              </ScrollView>
            ) : (
              <View style={s.body}>{children}</View>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(4, 2, 16, 0.72)',
  },
  keyboard: { width: '100%', maxHeight: '92%' },
  panel: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: palette.lineStrong,
    backgroundColor: '#0F0A2E',
    paddingHorizontal: spacing.lg,
    paddingTop: 10,
    maxHeight: '100%',
  },
  handle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(168, 150, 255, 0.3)',
    marginBottom: 12,
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginBottom: 14 },
  headCopy: { flex: 1, gap: 3 },
  title: { color: palette.ink, fontFamily: fonts.display, fontSize: 18, letterSpacing: -0.2 },
  subtitle: { color: palette.inkMuted, fontFamily: fonts.body, fontSize: 12, lineHeight: 17 },
  close: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: palette.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(12, 8, 34, 0.6)',
  },
  body: { gap: spacing.md, paddingBottom: spacing.sm },
});
