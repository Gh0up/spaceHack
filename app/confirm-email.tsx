import { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ActivityIndicator, Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { confirmEmail } from '../src/api/endpoints';
import { getErrorMessage } from '../src/api/errors';
import { useAuthStore } from '../src/store/useAuthStore';
import { colors } from '../src/constants/colors';
import { spacing } from '../src/constants/spacing';

type Status = 'loading' | 'success' | 'error';

/**
 * Ссылка подтверждения email приходит из бэкенда:
 * GET /api/v1/auth/confirm-email?token=... (app/services/email.py).
 */
export default function ConfirmEmailScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const router = useRouter();
  const isLoggedIn = useAuthStore((s) => !!s.accessToken);
  const refreshUser = useAuthStore((s) => s.refreshUser);

  const [status, setStatus] = useState<Status>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('В ссылке отсутствует токен подтверждения');
      return;
    }

    let active = true;
    confirmEmail(String(token))
      .then((res) => {
        if (!active) return;
        setStatus('success');
        setMessage(res.message);
        if (isLoggedIn) void refreshUser();
      })
      .catch((e) => {
        if (!active) return;
        setStatus('error');
        setMessage(getErrorMessage(e, 'Не удалось подтвердить email'));
      });

    return () => {
      active = false;
    };
  }, [token, isLoggedIn, refreshUser]);

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <View style={s.content}>
        {status === 'loading' && (
          <>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={s.title}>Подтверждаем email…</Text>
          </>
        )}

        {status !== 'loading' && (
          <>
            <Ionicons
              name={status === 'success' ? 'checkmark-circle' : 'close-circle'}
              size={64}
              color={status === 'success' ? colors.success : colors.danger}
            />
            <Text style={s.title}>
              {status === 'success' ? 'Email подтверждён' : 'Ошибка подтверждения'}
            </Text>
            <Text style={s.message}>{message}</Text>
          </>
        )}

        <Pressable
          style={s.btn}
          onPress={() => router.replace(isLoggedIn ? '/(tabs)/profile' : '/(auth)/login')}
        >
          <Text style={s.btnText}>
            {isLoggedIn ? 'Перейти в профиль' : 'Перейти ко входу'}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
  title: { color: colors.text, fontSize: 20, fontWeight: '700', textAlign: 'center' },
  message: { color: colors.textMuted, fontSize: 14, textAlign: 'center' },
  btn: { marginTop: spacing.lg, backgroundColor: colors.primary, paddingHorizontal: spacing.xl, paddingVertical: 14, borderRadius: 12 },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 16 },
});
