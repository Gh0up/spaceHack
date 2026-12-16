import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Sky } from '../../src/components/ui/Sky';
import { Button } from '../../src/components/ui/Button';
import { Field } from '../../src/components/ui/Field';
import { Notice } from '../../src/components/ui/Notice';
import { useAuthStore } from '../../src/store/useAuthStore';
import { isEmail, isPassword, isUsername } from '../../src/utils/validation';
import { fonts, palette, spacing } from '../../src/theme/tokens';

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const { register, isLoading, error, clearError } = useAuthStore();
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    clearError();
  }, [clearError]);

  const validate = () => {
    if (!email.trim() || !username.trim() || !password || !confirm) return 'Заполните обязательные поля';
    if (!isEmail(email)) return 'Некорректный email';
    if (!isUsername(username.trim())) return 'Юзернейм: 3–50 символов, только латиница, цифры и _';
    if (!isPassword(password)) return 'Пароль от 8 до 128 символов';
    if (password !== confirm) return 'Пароли не совпадают';
    return null;
  };

  const onSubmit = async () => {
    const err = validate();
    setLocalError(err);
    if (err) return;
    await register(
      email.trim().toLowerCase(),
      password,
      username.trim(),
      displayName.trim() || undefined,
    );
  };

  const shownError = localError ?? error;

  return (
    <View style={s.root}>
      <Sky />
      <KeyboardAvoidingView
        style={s.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            s.scroll,
            { paddingTop: insets.top + 38, paddingBottom: insets.bottom + 28 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={s.brand}>
            <LinearGradient colors={['#E7DCFF', '#7A5CFF']} style={s.orb} />
            <View style={s.orbit} />
            <Text style={s.brandName}>spaceHack</Text>
            <Text style={s.eyebrow}>новый экипаж</Text>
          </View>

          <Text style={s.title}>Занять место на орбите</Text>
          <Text style={s.lead}>
            Аккаунт нужен для ленты и карточек. Email подтверждать не обязательно — можно
            сразу писать.
          </Text>

          <View style={s.form}>
            <Field
              label="Email"
              placeholder="you@spacehack.app"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                setLocalError(null);
              }}
            />
            <Field
              label="Юзернейм"
              placeholder="duchkoff"
              autoCapitalize="none"
              autoCorrect={false}
              hint="Латиница, цифры и _, от 3 до 50 символов."
              value={username}
              onChangeText={(v) => {
                setUsername(v);
                setLocalError(null);
              }}
            />
            <Field
              label="Имя"
              placeholder="Как подписывать записи (необязательно)"
              maxLength={100}
              value={displayName}
              onChangeText={(v) => {
                setDisplayName(v);
                setLocalError(null);
              }}
            />
            <Field
              label="Пароль"
              placeholder="••••••••"
              secure
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                setLocalError(null);
              }}
            />
            <Field
              label="Повторите пароль"
              placeholder="••••••••"
              secure
              value={confirm}
              onChangeText={(v) => {
                setConfirm(v);
                setLocalError(null);
              }}
              error={confirm && password !== confirm ? 'Пароли не совпадают.' : null}
            />

            {shownError ? <Notice tone="danger">{shownError}</Notice> : null}

            <Button
              title="Зарегистрироваться"
              onPress={() => void onSubmit()}
              loading={isLoading}
              wide
            />

            <Link href="/(auth)/login" asChild>
              <Pressable style={s.loginLink}>
                <Ionicons name="chevron-back" size={14} color={palette.cyan} />
                <Text style={s.loginText}>Уже есть аккаунт? Войти</Text>
              </Pressable>
            </Link>
          </View>

          <Text style={s.footer}>
            Регистрация идёт через выбранный сервер API. Тестовый сервер задаётся на экране
            входа.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.void },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
  },
  brand: { gap: 6, marginBottom: 6 },
  orb: { width: 38, height: 38, borderRadius: 19, marginBottom: spacing.sm },
  orbit: {
    position: 'absolute',
    left: -12,
    top: 8,
    width: 62,
    height: 24,
    borderRadius: 31,
    borderWidth: 1.4,
    borderColor: 'rgba(99, 230, 255, 0.7)',
    transform: [{ rotate: '-17deg' }],
  },
  brandName: {
    color: palette.ink,
    fontFamily: fonts.display,
    fontSize: 22,
    letterSpacing: -0.6,
  },
  eyebrow: {
    color: palette.cyan,
    fontFamily: fonts.semibold,
    fontSize: 9.5,
    letterSpacing: 2.4,
    textTransform: 'uppercase',
  },
  title: {
    color: palette.ink,
    fontFamily: fonts.display,
    fontSize: 26,
    lineHeight: 33,
    letterSpacing: -0.6,
  },
  lead: { color: palette.inkMuted, fontFamily: fonts.body, fontSize: 13, lineHeight: 20, marginTop: -6 },
  form: { gap: spacing.md, marginTop: 4 },
  loginLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
  },
  loginText: { color: palette.cyan, fontFamily: fonts.medium, fontSize: 12.5 },
  footer: {
    color: palette.inkFaint,
    fontFamily: fonts.body,
    fontSize: 10.5,
    lineHeight: 16,
    textAlign: 'center',
  },
});
