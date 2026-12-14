import React, { useState } from 'react';
import {
  Modal, View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { usersApi } from '../../api/endpoints';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import type { User } from '../../types/user';

interface Props {
  visible: boolean;
  user: User;
  onClose: () => void;
  onUpdated: (u: User) => void;
}

export const EditProfileModal: React.FC<Props> = ({ visible, user, onClose, onUpdated }) => {
  const [name, setName] = useState(user.displayName ?? user.name ?? '');
  const [bio, setBio] = useState(user.bio ?? '');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const pickAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Нет доступа к галерее');
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: false,
      quality: 0.7,
    });
    if (!res.canceled && res.assets?.[0]?.uri) setAvatarUri(res.assets[0].uri);
  };

  const save = async () => {
    setBusy(true);
    try {
      const updated = await usersApi.updateMe({
        name: name.trim(),
        bio: bio.trim(),
        avatarUri: avatarUri ?? undefined,
      });
      onUpdated(updated);
      onClose();
    } catch (e: any) {
      Alert.alert('Ошибка', e?.detail ?? e?.message ?? 'Не удалось сохранить');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={s.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.sheet}>
          <ScrollView contentContainerStyle={{ gap: spacing.md }}>
            <View style={s.row}>
              <Text style={s.title}>Редактировать</Text>
              <TouchableOpacity onPress={onClose} disabled={busy}>
                <Text style={s.cancel}>Отмена</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={s.avatarPicker} onPress={pickAvatar} disabled={busy}>
              {avatarUri || user.avatarUrl ? (
                <Image source={{ uri: avatarUri ?? user.avatarUrl }} style={s.avatar} contentFit="cover" />
              ) : (
                <Text style={s.avatarText}>+ Фото</Text>
              )}
            </TouchableOpacity>

            <TextInput
              style={s.input}
              placeholder="Имя"
              placeholderTextColor={colors.textMuted}
              value={name}
              onChangeText={setName}
              editable={!busy}
            />
            <TextInput
              style={[s.input, { minHeight: 80, textAlignVertical: 'top' }]}
              placeholder="Био"
              placeholderTextColor={colors.textMuted}
              value={bio}
              onChangeText={setBio}
              multiline
              editable={!busy}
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
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: spacing.xl },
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