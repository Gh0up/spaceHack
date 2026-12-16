import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts, palette } from '../../theme/tokens';

/** Просмотр фото целиком: затемнение, картинка contain, закрытие по тапу. */
export function Lightbox({
  uri,
  caption,
  onClose,
}: {
  uri: string | null;
  caption?: string;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={Boolean(uri)} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={s.root}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Закрыть фото" />
        {uri ? (
          <Image source={{ uri }} style={s.image} contentFit="contain" transition={160} />
        ) : null}
        <Pressable
          onPress={onClose}
          style={[s.close, { top: insets.top + 12 }]}
          accessibilityLabel="Закрыть"
        >
          <Ionicons name="close" size={20} color={palette.ink} />
        </Pressable>
        {caption ? (
          <Text style={[s.caption, { bottom: insets.bottom + 22 }]} numberOfLines={2}>
            {caption}
          </Text>
        ) : null}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'rgba(3, 2, 12, 0.96)', justifyContent: 'center' },
  image: { width: '100%', height: '82%' },
  close: {
    position: 'absolute',
    right: 16,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(12, 8, 34, 0.8)',
  },
  caption: {
    position: 'absolute',
    alignSelf: 'center',
    color: palette.inkMuted,
    fontFamily: fonts.body,
    fontSize: 12,
  },
});
