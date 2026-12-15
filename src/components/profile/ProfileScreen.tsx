import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { resendConfirmation } from '../../api/endpoints';
import { getErrorMessage } from '../../api/errors';
import { showAlert } from '../../utils/alert';
import { useAuthStore } from '../../store/useAuthStore';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import { ProfileHeader } from './ProfileHeader';
import { EditProfileModal } from './EditProfileModal';

export const ProfileScreen: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const logout = useAuthStore((s) => s.logout);
  const logoutAll = useAuthStore((s) => s.logoutAll);
  const [editVisible, setEditVisible] = useState(false);
  const [resending, setResending] = useState(false);

  if (!user) {
    return (
      <SafeAreaView style={s.center} edges={['top']}>
        <ActivityIndicator color={colors.primary} />
      </SafeAreaView>
    );
  }

  const onResend = async () => {
    setResending(true);
    try {
      const res = await resendConfirmation();
      showAlert('Готово', res.message);
    } catch (e) {
      showAlert('Ошибка', getErrorMessage(e, 'Не удалось отправить письмо'));
    } finally {
      setResending(false);
    }
  };

  const onLogout = () => {
    showAlert('Выход', 'Выйти из аккаунта?', [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Выйти', style: 'destructive', onPress: () => void logout() },
    ]);
  };

  const onLogoutAll = () => {
    showAlert('Выход на всех устройствах', 'Завершить все сессии?', [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Завершить', style: 'destructive', onPress: () => void logoutAll() },
    ]);
  };

  const confirmed = user.email_confirmed;

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <ScrollView contentContainerStyle={s.content}>
        <ProfileHeader user={user} />

        <View style={s.confirmRow}>
          <Ionicons
            name={confirmed ? 'checkmark-circle' : 'alert-circle'}
            size={18}
            color={confirmed ? colors.success : colors.danger}
          />
          <Text style={[s.confirmText, !confirmed && { color: colors.danger }]}>
            {confirmed ? 'Email подтверждён' : 'Email не подтверждён'}
          </Text>
        </View>

        {!confirmed && (
          <TouchableOpacity style={s.resendBtn} onPress={onResend} disabled={resending}>
            {resending
              ? <ActivityIndicator color={colors.primary} />
              : <Text style={s.resendText}>Отправить письмо повторно</Text>}
          </TouchableOpacity>
        )}

        <TouchableOpacity style={s.editBtn} onPress={() => setEditVisible(true)}>
          <Ionicons name="create-outline" size={18} color={colors.primary} />
          <Text style={s.editText}>Редактировать</Text>
        </TouchableOpacity>

        <TouchableOpacity style={s.logoutBtn} onPress={onLogout}>
          <Ionicons name="log-out-outline" size={18} color={colors.danger} />
          <Text style={s.logoutText}>Выйти</Text>
        </TouchableOpacity>

        <TouchableOpacity style={s.logoutAllBtn} onPress={onLogoutAll}>
          <Text style={s.logoutAllText}>Выйти на всех устройствах</Text>
        </TouchableOpacity>
      </ScrollView>

      <EditProfileModal
        visible={editVisible}
        user={user}
        onClose={() => setEditVisible(false)}
        onUpdated={setUser}
      />
    </SafeAreaView>
  );
};

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md },
  confirmRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  confirmText: { color: colors.success, fontSize: 14, fontWeight: '600' },
  resendBtn: { alignItems: 'center', paddingVertical: 8 },
  resendText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  editBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: colors.primary, paddingVertical: 12, borderRadius: 12 },
  editText: { color: colors.primary, fontWeight: '600', fontSize: 15 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12 },
  logoutText: { color: colors.danger, fontWeight: '600', fontSize: 15 },
  logoutAllBtn: { alignItems: 'center', paddingVertical: 8 },
  logoutAllText: { color: colors.textMuted, fontSize: 13 },
});
