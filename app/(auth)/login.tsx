import { useEffect, useState } from 'react';
import {
  View, Text, Pressable, StyleSheet, ActivityIndicator,
  KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { Link } from 'expo-router';
import { useAuthStore } from '../../src/store/useAuthStore';
import { Input } from '../../src/components/common/Input';
import { colors } from '../../src/constants/colors';
import { spacing } from '../../src/constants/spacing';
import { isEmail } from '../../src/utils/validation';
import { initServerUrl, pingServer, saveServerUrl } from '../../src/api/server';

export default function LoginScreen() {
  const { login, isLoading, error, clearError } = useAuthStore();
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

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>Вход</Text>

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

        {!!shownError && <Text style={s.error}>{shownError}</Text>}

        <Pressable style={[s.btn, isLoading && { opacity: 0.6 }]} onPress={onSubmit} disabled={isLoading}>
          {isLoading
            ? <ActivityIndicator color="#fff" />
            : <Text style={s.btnText}>Войти</Text>}
        </Pressable>

        <Link href="/(auth)/register" style={s.link}>
          Нет аккаунта? Зарегистрироваться
        </Link>

        <Pressable style={s.serverToggle} onPress={() => setServerOpen((v) => !v)}>
          <Text style={s.serverToggleText}>
            Сервер для теста · {serverUrl.replace(/^https?:\/\//, '')}
          </Text>
          <Text style={s.serverChevron}>{serverOpen ? '▴' : '▾'}</Text>
        </Pressable>

        {serverOpen && (
          <View style={s.serverPanel}>
            <Text style={s.serverHint}>
              IP компьютера и порт API. Телефон и компьютер — в одной Wi-Fi.
            </Text>
            <Input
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
            <View style={s.serverActions}>
              <Pressable
                style={[s.serverBtn, serverBusy && { opacity: 0.6 }]}
                onPress={checkServer}
                disabled={serverBusy}
              >
                {serverBusy
                  ? <ActivityIndicator color={colors.primary} size="small" />
                  : <Text style={s.serverBtnText}>Проверить связь</Text>}
              </Pressable>
            </View>
            {!!serverStatus && (
              <Text style={[s.serverStatus, serverStatus.ok ? s.serverStatusOk : s.serverStatusFail]}>
                {serverStatus.text}
              </Text>
            )}
            <Text style={s.serverHint}>API: {serverUrl.replace(/\/+$/, '')}/api/v1</Text>
          </View>
        )}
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
  serverToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.xl,
    paddingVertical: 8,
  },
  serverToggleText: { color: colors.textMuted, fontSize: 12 },
  serverChevron: { color: colors.textMuted, fontSize: 12 },
  serverPanel: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  serverHint: { color: colors.textMuted, fontSize: 11.5, lineHeight: 17 },
  serverActions: { flexDirection: 'row', gap: 8 },
  serverBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
  },
  serverBtnText: { color: colors.primary, fontSize: 13, fontWeight: '600' },
  serverStatus: { fontSize: 12, lineHeight: 17 },
  serverStatusOk: { color: colors.success },
  serverStatusFail: { color: colors.danger },
});