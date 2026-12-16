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
import { isEmail } from '../../src/utils/validation';
import { initServerUrl, pingServer, saveServerUrl } from '../../src/api/server';
import { fonts, palette, radius, spacing } from '../../src/theme/tokens';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login, isLoading, error, clearError, enterDemo } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [serverOpen, setServerOpen] = useState(false);
  const [serverUrl, setServerUrl] = useState('http://localhost:8000');
  const [serverBusy, setServerBusy] = useState(false);
  const [serverStatus, setServerStatus] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    clearError();
  }, [clearError]);

  useEffect(() => {
    void initServerUrl().then(setServerUrl);
  }, []);

  const checkServer = async () => {
    setServerBusy(true);
    setServerStatus(null);
    const health = await pingServer(serverUrl);
    setServerStatus({ ok: health.ok, text: health.detail });
    setServerBusy(false);
  };

  const validate = () => {
    if (!email.trim() || !password) return 'Заполните все поля';
    if (!isEmail(email)) return 'Некорректный email';
    return null;
  };

  const onSubmit = async () => {
    const err = validate();
    setLocalError(err);
    if (err) return;

    // Сохраняем адрес сервера до входа: запросы сразу уйдут на нужный хост.
    try {
      const saved = await saveServerUrl(serverUrl);
      setServerUrl(saved);
    } catch {
      setLocalError('Адрес сервера выглядит как 192.168.0.5:8000');
      setServerOpen(true);
      return;
    }

    await login(email.trim().toLowerCase(), password);
  };

  const shownError = localError ?? error;
  const serverLabel = serverUrl.replace(/^https?:\/\//, '');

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
            <LinearGradient
              colors={['#E7DCFF', '#7A5CFF']}
              start={{ x: 0.2, y: 0 }}
              end={{ x: 0.9, y: 1 }}
              style={s.orb}
            />
            <View style={s.orbit} />
            <Text style={s.brandName}>spaceHack</Text>
            <Text style={s.eyebrow}>орбитальная сеть</Text>
          </View>

          <Text style={s.title}>С возвращением на орбиту</Text>
          <Text style={s.lead}>
            Лента экипажа, кадры и карточки-воспоминания. Один аккаунт — и вы в сети.
          </Text>

          <View style={s.form}>
            <Field
              label="Email"
              placeholder="duchkoff@spacehack.app"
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
              label="Пароль"
              placeholder="••••••••"
              secure
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                setLocalError(null);
              }}
            />

            {shownError ? <Notice tone="danger">{shownError}</Notice> : null}

            <Button title="Войти" onPress={() => void onSubmit()} loading={isLoading} wide />

            <View style={s.demoRow}>
              <View style={s.rule} />
              <Text style={s.ruleText}>или</Text>
              <View style={s.rule} />
            </View>

            <Pressable
              onPress={enterDemo}
              style={({ pressed }) => [s.demoBtn, pressed && { opacity: 0.8 }]}
              accessibilityRole="button"
              accessibilityHint="Открывает приложение с демо-записями без сервера"
            >
              <Ionicons name="planet-outline" size={18} color={palette.cyan} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.demoTitle}>Демо-режим</Text>
                <Text style={s.demoHint}>Полное приложение без сервера: лента, друзья, карточки</Text>
              </View>
              <Ionicons name="arrow-forward" size={16} color={palette.inkMuted} />
            </Pressable>

            <Link href="/(auth)/register" asChild>
              <Pressable style={s.registerLink}>
                <Text style={s.registerText}>Нет аккаунта? Зарегистрироваться</Text>
              </Pressable>
            </Link>
          </View>

          <Pressable style={s.serverToggle} onPress={() => setServerOpen((v) => !v)}>
            <Ionicons name="server-outline" size={13} color={palette.inkMuted} />
            <Text style={s.serverToggleText}>Сервер для теста · {serverLabel}</Text>
            <Ionicons
              name={serverOpen ? 'chevron-up' : 'chevron-down'}
              size={13}
              color={palette.inkMuted}
            />
          </Pressable>

          {serverOpen ? (
            <View style={s.serverPanel}>
              <Text style={s.serverHint}>
                IP компьютера и порт API. Телефон и компьютер — в одной Wi-Fi.
              </Text>
              <Field
                placeholder="192.168.0.5:8000"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                value={serverUrl}
                onChangeText={(v) => {
                  setServerUrl(v);
                  setServerStatus(null);
                }}
              />
              <Button
                title="Проверить связь"
                size="sm"
                variant="ghost"
                icon="pulse-outline"
                onPress={() => void checkServer()}
                loading={serverBusy}
              />
              {serverStatus ? (
                <Notice tone={serverStatus.ok ? 'success' : 'danger'}>
                  {serverStatus.text}
                </Notice>
              ) : null}
              <Text style={s.serverHint}>API: {serverUrl.replace(/\/+$/, '')}/api/v1</Text>
            </View>
          ) : null}

          <Text style={s.footer}>
            Демо-данные хранятся на устройстве. Для живой ленты укажите сервер и войдите
            в аккаунт.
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
  orb: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginBottom: spacing.sm,
  },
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
  demoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginVertical: 2 },
  rule: { flex: 1, height: 1, backgroundColor: palette.line },
  ruleText: {
    color: palette.inkFaint,
    fontFamily: fonts.body,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 1.4,
  },
  demoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md + 2,
    borderRadius: radius.tile,
    borderWidth: 1,
    borderColor: palette.lineCyan,
    backgroundColor: 'rgba(99, 230, 255, 0.07)',
  },
  demoTitle: { color: palette.ink, fontFamily: fonts.semibold, fontSize: 13.5 },
  demoHint: { color: palette.inkMuted, fontFamily: fonts.body, fontSize: 11, lineHeight: 16 },
  registerLink: { alignItems: 'center', paddingVertical: 6 },
  registerText: { color: palette.cyan, fontFamily: fonts.medium, fontSize: 12.5 },
  serverToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  serverToggleText: { color: palette.inkMuted, fontFamily: fonts.body, fontSize: 12 },
  serverPanel: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.tile,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: 'rgba(18, 12, 46, 0.8)',
  },
  serverHint: { color: palette.inkFaint, fontFamily: fonts.body, fontSize: 11, lineHeight: 16 },
  footer: {
    color: palette.inkFaint,
    fontFamily: fonts.body,
    fontSize: 10.5,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
});
