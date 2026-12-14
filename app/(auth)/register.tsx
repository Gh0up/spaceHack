import { useState } from 'react';
import {
  View, Text, Pressable, StyleSheet, ActivityIndicator,
  KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { Link } from 'expo-router';
import { useAuthStore } from '../../public/src/store/useAuthStore';
import { Input } from '../../public/src/components/common/Input';
import { colors } from '../../public/src/constants/colors';
import { spacing } from '../../public/src/constants/spacing';
import { isEmail } from '../../public/src/utils/validation';

export default function RegisterScreen() {
  const { register, isLoading, error } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const validate = () => {
    if (!email.trim() || !password || !confirm) return 'Заполните все поля';
    if (!isEmail(email)) return 'Некорректный email';
    if (password.length < 6) return 'Пароль минимум 6 символов';
    if (password !== confirm) return 'Пароли не совпадают';
    return null;
  };

  const onSubmit = async () => {
    const err = validate();
    setLocalError(err);
    if (err) return;
    await register(email.trim().toLowerCase(), password);
  };

  const shownError = localError ?? error;

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>Регистрация</Text>

        <Input
          placeholder="Email"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={(v) => { setEmail(v); setLocalError(null); }}
        />
        <Input
          placeholder="Пароль"
          secureTextEntry
          value={password}
          onChangeText={(v) => { setPassword(v); setLocalError(null); }}
        />
        <Input
          placeholder="Повтори пароль"
          secureTextEntry
          value={confirm}
          onChangeText={(v) => { setConfirm(v); setLocalError(null); }}
        />

        {!!shownError && <Text style={s.error}>{shownError}</Text>}

        <Pressable style={[s.btn, isLoading && { opacity: 0.6 }]} onPress={onSubmit} disabled={isLoading}>
          {isLoading
            ? <ActivityIndicator color="#fff" />
            : <Text style={s.btnText}>Зарегистрироваться</Text>}
        </Pressable>

        <Link href="/(auth)/login" style={s.link}>
          Уже есть аккаунт? Войти
        </Link>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
  title: { fontSize: 28, fontWeight: '700', color: colors.text, marginBottom: spacing.md },
  error: { color: colors.danger, fontSize: 13 },
  btn: { backgroundColor: colors.primary, padding: 16, borderRadius: 12, alignItems: 'center', marginTop: spacing.sm },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  link: { color: colors.primary, textAlign: 'center', marginTop: spacing.lg },
});