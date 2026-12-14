import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/useAuthStore';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import { ProfileHeader } from './ProfileHeader';
import { EditProfileModal } from './EditProfileModal';

export const ProfileScreen: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s: any) => s.setUser);
  const logout = useAuthStore((s) => s.logout);
  const [editVisible, setEditVisible] = useState(false);

  if (!user) return null;

  const onLogout = () => {
    Alert.alert('Выход', 'Выйти из аккаунта?', [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Выйти', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <ScrollView contentContainerStyle={s.content}>
        <ProfileHeader user={user} />

        <TouchableOpacity style={s.editBtn} onPress={() => setEditVisible(true)}>
          <Ionicons name="create-outline" size={18} color={colors.primary} />
          <Text style={s.editText}>Редактировать</Text>
        </TouchableOpacity>

        <TouchableOpacity style={s.logoutBtn} onPress={onLogout}>
          <Ionicons name="log-out-outline" size={18} color={colors.danger} />
          <Text style={s.logoutText}>Выйти</Text>
        </TouchableOpacity>
      </ScrollView>

      <EditProfileModal
        visible={editVisible}
        user={user}
        onClose={() => setEditVisible(false)}
        onUpdated={(u) => setUser?.(u)}
      />
    </SafeAreaView>
  );
};

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md },
  editBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: colors.primary, paddingVertical: 12, borderRadius: 12 },
  editText: { color: colors.primary, fontWeight: '600', fontSize: 15 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12 },
  logoutText: { color: colors.danger, fontWeight: '600', fontSize: 15 },
});