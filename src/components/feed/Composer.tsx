import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { useAuthStore } from '../../store/useAuthStore';
import { useFeedStore } from '../../store/useFeedStore';
import { usePrefsStore } from '../../store/usePrefsStore';
import { getErrorMessage } from '../../api/errors';
import { fonts, palette, radius, spacing } from '../../theme/tokens';
import type { PickedImage, Post } from '../../types';

/** Композер живёт в профиле: лента только читает записи. */
export function Composer({ onPublished }: { onPublished?: (post: Post) => void }) {
  const user = useAuthStore((state) => state.user);
  const createPost = useFeedStore((state) => state.createPost);
  const localAvatar = usePrefsStore((state) => state.localAvatar);

  const [text, setText] = useState('');
  const [image, setImage] = useState<PickedImage | null>(null);
  const [busy, setBusy] = useState(false);

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Нет доступа', 'Разрешите доступ к галерее в настройках телефона.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: false,
      quality: 0.7,
      preferredAssetRepresentationMode:
        ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    const asset = result.canceled ? undefined : result.assets?.[0];
    if (!asset) return;
    setImage({
      uri: asset.uri,
      mimeType: asset.mimeType,
      fileName: asset.fileName,
      fileSize: asset.fileSize,
    });
  };

  const submit = async () => {
    if (!text.trim() && !image) {
      Alert.alert('Пустая запись', 'Добавьте текст или фото.');
      return;
    }
    setBusy(true);
    try {
      const post = await createPost(text.trim() || undefined, image ?? undefined);
      setText('');
      setImage(null);
      onPublished?.(post);
    } catch (e) {
      Alert.alert('Ошибка', getErrorMessage(e, 'Не удалось опубликовать запись.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={s.card}>
      <View style={s.head}>
        <Avatar
          name={user?.display_name || user?.username || 'Я'}
          username={user?.username}
          uri={localAvatar || user?.avatar_url}
          size={38}
        />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Что нового на орбите?"
          placeholderTextColor={palette.inkFaint}
          multiline
          maxLength={2000}
          style={s.input}
        />
      </View>

      {image ? (
        <View style={s.previewWrap}>
          <Image source={{ uri: image.uri }} style={s.preview} contentFit="cover" />
          <Pressable onPress={() => setImage(null)} style={s.remove} accessibilityLabel="Убрать фото">
            <Ionicons name="close" size={15} color="#FFFFFF" />
          </Pressable>
        </View>
      ) : null}

      <View style={s.footer}>
        <Pressable onPress={() => void pickImage()} style={s.attach}>
          <Ionicons name="image-outline" size={17} color={palette.cyan} />
          <Text style={s.attachText}>Фото</Text>
        </Pressable>
        <Button
          title="Опубликовать"
          size="sm"
          icon="send"
          onPress={() => void submit()}
          loading={busy}
          disabled={!text.trim() && !image}
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    padding: spacing.md + 2,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    borderRadius: radius.tile,
    backgroundColor: 'rgba(24, 17, 60, 0.86)',
    gap: spacing.md,
  },
  head: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  input: {
    flex: 1,
    minHeight: 72,
    color: palette.ink,
    fontFamily: fonts.body,
    fontSize: 14.5,
    lineHeight: 21,
    textAlignVertical: 'top',
    paddingTop: 4,
  },
  previewWrap: { borderRadius: 14, overflow: 'hidden' },
  preview: { width: '100%', height: 190 },
  remove: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(4, 2, 16, 0.7)',
  },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  attach: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  attachText: { color: palette.cyan, fontFamily: fonts.medium, fontSize: 12 },
});
