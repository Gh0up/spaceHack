import React, { useEffect, useState } from 'react';
import {
  Modal, View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { resolveMediaUrl } from '../../api/config';
import { usersApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/errors';
import { showAlert } from '../../utils/alert';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import type { PickedImage, User, UserUpdatePayload } from '../../types';

interface Props {
  visible: boolean;
  user: User;
  onClose: () => void;
  onUpdated: (u: User) => void;
}

export const EditProfileModal: React.FC<Props> = ({ visible, user, onClose, onUpdated }) => {
  const [displayName, setDisplayName] = useState(user.display_name ?? '');
  const [bio, setBio] = useState(user.bio ?? '');
  const [avatar, setAvatar] = useState<PickedImage | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDisplayName(user.display_name ?? '');
    setBio(user.bio ?? '');
    setAvatar(null);
  }, [visible, user.id, user.display_name, user.bio]);

  const pickAvatar = async () => {
    if (Platform.OS !== 'web') {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showAlert('Нет доступа к галерее');
        return;
      }
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: false,
      quality: 0.7,
      preferredAssetRepresentationMode:
        ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    const asset = res.canceled ? undefined : res.assets?.[0];
    if (asset) {
      setAvatar({
        uri: asset.uri,
        mimeType: asset.mimeType,
        fileName: asset.fileName,
        fileSize: asset.fileSize,
      });
    }
  };

  const save = async () => {
    const nextName = displayName.trim();
    const nextBio = bio.trim();

    // Лимиты из app/schemas/user.py -> UserUpdate
    if (nextName.length > 100) {
      showAlert('Ошибка', 'Имя не должно превышать 100 символов');
      return;
    }
    if (nextBio.length > 500) {
      showAlert('Ошибка', 'Био не должно превышать 500 символов');
      return;
    }

    setBusy(true);
    try {
      let updated = user;

      // 1) Аватар: POST /users/me/avatar (multipart, поле "file")
      if (avatar) updated = await usersApi.uploadAvatar(avatar);

      // 2) Текстовые поля: PATCH /users/me (JSON: display_name, bio).
      // UserUpdate игнорирует null, поэтому отправляем только изменённые поля.
      const payload: UserUpdatePayload = {};
      if (nextName !== (user.display_name ?? '')) payload.display_name = nextName;
      if (nextBio !== (user.bio ?? '')) payload.bio = nextBio;
      if (Object.keys(payload).length > 0) updated = await usersApi.updateMe(payload);

      onUpdated(updated);
      onClose();
    } catch (e) {
      showAlert('Ошибка', getErrorMessage(e, 'Не удалось сохранить'));
    } finally {
      setBusy(false);
    }
  };

  const avatarPreview = avatar?.uri ?? resolveMediaUrl(user.avatar_url);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={s.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={s.sheet}>
          <ScrollView
            contentContainerStyle={{ gap: spacing.md }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={s.row}>
              <Text style={s.title}>Редактировать</Text>
              <TouchableOpacity onPress={onClose} disabled={busy}>
                <Text style={s.cancel}>Отмена</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={s.avatarPicker} onPress={pickAvatar} disabled={busy}>
              {avatarPreview ? (
                <Image source={{ uri: avatarPreview }} style={s.avatar} contentFit="cover" />
              ) : (
                <Text style={s.avatarText}>+ Фото</Text>
              )}
            </TouchableOpacity>

            <TextInput
              style={s.input}
              placeholder="Имя"
              placeholderTextColor={colors.textMuted}
              value={displayName}
              onChangeText={setDisplayName}
              editable={!busy}
              maxLength={100}
            />
            <TextInput
              style={[s.input, { minHeight: 80, textAlignVertical: 'top' }]}
              placeholder="Био"
              placeholderTextColor={colors.textMuted}
              value={bio}
              onChangeText={setBio}
              multiline
              editable={!busy}
              maxLength={500}
            />

            <TouchableOpacity style={[s.saveBtn, busy && { opacity: 0.6 }]} onPress={save} disabled={busy}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.saveText}>Сохранить</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: spacing.xl, maxHeight: '90%' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: colors.text, fontSize: 18, fontWeight: '700' },
  cancel: { color: colors.textMuted },
  avatarPicker: { alignSelf: 'center', width: 88, height: 88, borderRadius: 44, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatar: { width: 88, height: 88 },
  avatarText: { color: colors.primary, fontWeight: '600' },
  input: { backgroundColor: colors.bg, color: colors.text, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: spacing.md },
  saveBtn: { backgroundColor: colors.primary, padding: 14, borderRadius: 12, alignItems: 'center' },
  saveText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
