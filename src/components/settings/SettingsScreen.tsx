import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { PageHeader, Screen, SectionTitle } from '../ui/Screen';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { Notice } from '../ui/Notice';
import { SwitchRow } from '../ui/SwitchRow';
import { useAuthStore } from '../../store/useAuthStore';
import { usePrefsStore } from '../../store/usePrefsStore';
import { useFeedStore } from '../../store/useFeedStore';
import { initServerUrl, pingServer, saveServerUrl } from '../../api/server';
import { PASSWORD_HINT, passwordValid } from '../../logic/password';
import { fonts, gradients, palette, radius, spacing } from '../../theme/tokens';

const VERSION = '1.0.0';

function Card({ children }: { children: React.ReactNode }) {
  return <View style={s.card}>{children}</View>;
}

function CardHead({ icon, title, sub }: { icon: keyof typeof Ionicons.glyphMap; title: string; sub: string }) {
  return (
    <View style={s.cardHead}>
      <View style={s.cardIcon}>
        <Ionicons name={icon} size={17} color={palette.cyan} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.cardTitle}>{title}</Text>
        <Text style={s.cardSub}>{sub}</Text>
      </View>
    </View>
  );
}

export function SettingsScreen() {
  const user = useAuthStore((state) => state.user);
  const isDemo = useAuthStore((state) => state.isDemo);
  const logout = useAuthStore((state) => state.logout);
  const resetFeed = useFeedStore((state) => state.reset);

  const theme = usePrefsStore((state) => state.theme);
  const setTheme = usePrefsStore((state) => state.setTheme);
  const privateProfile = usePrefsStore((state) => state.privateProfile);
  const setPrivateProfile = usePrefsStore((state) => state.setPrivateProfile);
  const twoFactor = usePrefsStore((state) => state.twoFactor);
  const setTwoFactor = usePrefsStore((state) => state.setTwoFactor);

  const [saved, setSaved] = useState<string | null>(null);
  const [password, setPassword] = useState({ current: '', next: '', repeat: '' });
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordDone, setPasswordDone] = useState(false);

  const [server, setServer] = useState('http://localhost:8000');
  const [serverBusy, setServerBusy] = useState(false);
  const [serverStatus, setServerStatus] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    void initServerUrl().then(setServer);
  }, []);

  const flash = (message: string) => {
    setSaved(message);
    setTimeout(() => setSaved(null), 3200);
  };

  const submitPassword = () => {
    setPasswordDone(false);
    if (password.next !== password.repeat) {
      setPasswordError('Новый пароль и подтверждение не совпадают.');
      return;
    }
    if (!passwordValid(password.next)) {
      setPasswordError(PASSWORD_HINT);
      return;
    }
    if (!password.current) {
      setPasswordError('Введите текущий пароль.');
      return;
    }
    setPasswordError(null);
    setPasswordDone(true);
    setPassword({ current: '', next: '', repeat: '' });
  };

  const checkServer = async () => {
    setServerBusy(true);
    setServerStatus(null);
    try {
      const normalized = await saveServerUrl(server);
      setServer(normalized);
      const health = await pingServer(normalized);
      setServerStatus({ ok: health.ok, text: health.detail });
      if (health.ok && !isDemo) {
        flash('Адрес сервера сохранён. Перезайдите в аккаунт, чтобы обновить токены.');
      }
    } catch (e) {
      setServerStatus({
        ok: false,
        text: e instanceof Error ? e.message : 'Некорректный адрес сервера.',
      });
    } finally {
      setServerBusy(false);
    }
  };

  const confirmLogout = () => {
    Alert.alert('Выйти из аккаунта?', isDemo ? 'Демо-сессия завершится.' : 'Токены на этом устройстве будут удалены.', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Выйти',
        style: 'destructive',
        onPress: async () => {
          await logout();
          resetFeed();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  return (
    <Screen scroll>
      <PageHeader
        title="Настройки"
        eyebrow="управление"
        lead="Безопасность, тема, сервер и сведения о сборке."
      />

      {saved ? <Notice tone="success">{saved}</Notice> : null}

      <Card>
        <CardHead icon="shield-checkmark-outline" title="Безопасность" sub="Кто видит профиль и как защищён вход." />

        <SwitchRow
          value={privateProfile}
          onToggle={() => {
            setPrivateProfile(!privateProfile);
            flash(!privateProfile ? 'Профиль закрыт: посты видят только друзья.' : 'Профиль снова открыт.');
          }}
          title="Закрытый профиль"
          hint="Посты, друзья и статистика видны только друзьям. Остальные увидят заглушку и смогут отправить заявку."
        />

        <SwitchRow
          value={twoFactor}
          onToggle={() => {
            setTwoFactor(!twoFactor);
            flash(!twoFactor ? 'Двухфакторка включена (демо).' : 'Двухфакторка выключена.');
          }}
          title="Двухфакторная защита"
          hint="Код при входе с нового устройства. В демо переключатель только запоминается."
        />

        <View style={s.form}>
          <SectionTitle>Смена пароля</SectionTitle>
          <Field label="Текущий пароль" value={password.current} onChangeText={(value) => setPassword({ ...password, current: value })} secure placeholder="••••••••" />
          <Field
            label="Новый пароль"
            value={password.next}
            onChangeText={(value) => setPassword({ ...password, next: value })}
            secure
            hint={PASSWORD_HINT}
            placeholder="••••••••"
          />
          <Field
            label="Повторите новый пароль"
            value={password.repeat}
            onChangeText={(value) => setPassword({ ...password, repeat: value })}
            secure
            error={password.repeat && password.next !== password.repeat ? 'Пароли не совпадают.' : null}
            placeholder="••••••••"
          />
          {passwordError ? <Notice tone="danger">{passwordError}</Notice> : null}
          {passwordDone ? (
            <Notice tone="success">
              Пароль обновлён в демо-режиме. Настоящий API смену пароля пока не поддерживает.
            </Notice>
          ) : null}
          <Button title="Сменить пароль" size="sm" onPress={submitPassword} />
        </View>
      </Card>

      <Card>
        <CardHead icon="sparkles-outline" title="Тема" sub="Фон приложения и насыщенность космоса." />
        <View style={s.themes}>
          <Pressable onPress={() => setTheme('space')} style={[s.themeCard, theme === 'space' && s.themeCardActive]}>
            <LinearGradient
              colors={gradients.scene as unknown as [string, string, string]}
              style={s.themePreview}
            >
              <View style={s.starDot} />
              <View style={[s.starDot, { left: 42, top: 26 }]} />
              <View style={[s.starDot, { left: 74, top: 14 }]} />
            </LinearGradient>
            <Text style={s.themeName}>Космос</Text>
            <Text style={s.themeHint}>звёзды, туманности, орбиты</Text>
          </Pressable>

          <Pressable onPress={() => setTheme('quiet')} style={[s.themeCard, theme === 'quiet' && s.themeCardActive]}>
            <View style={[s.themePreview, { backgroundColor: palette.void }]}>
              <View style={[s.starDot, { opacity: 0.18, left: 62, top: 32 }]} />
            </View>
            <Text style={s.themeName}>Тишина</Text>
            <Text style={s.themeHint}>ровный тёмный фон без звёзд</Text>
          </Pressable>
        </View>
      </Card>

      <Card>
        <CardHead icon="server-outline" title="Сервер" sub="IP и порт компьютера, где запущен FastAPI." />
        <Field
          label="Адрес API"
          value={server}
          onChangeText={setServer}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="192.168.0.5:8000"
          hint="Телефон и компьютер должны быть в одной Wi-Fi. Для эмулятора — 10.0.2.2:8000."
        />
        {serverStatus ? (
          <Notice tone={serverStatus.ok ? 'success' : 'danger'}>{serverStatus.text}</Notice>
        ) : null}
        <Button
          title="Проверить и сохранить"
          size="sm"
          variant="ghost"
          icon="pulse-outline"
          onPress={() => void checkServer()}
          loading={serverBusy}
        />
        {isDemo ? (
          <Text style={s.note}>
            Вы в демо-режиме: адрес сохранится, но войти в аккаунт можно только через экран входа.
          </Text>
        ) : null}
      </Card>

      <Card>
        <CardHead icon="code-slash-outline" title="Сборка" sub="Версия и режим данных." />
        <View style={s.meta}>
          <View style={s.metaRow}>
            <Text style={s.metaKey}>Версия</Text>
            <Text style={s.metaValue}>spaceHack {VERSION}</Text>
          </View>
          <View style={s.metaRow}>
            <Text style={s.metaKey}>Режим</Text>
            <Text style={s.metaValue}>{isDemo ? 'демо без бэкенда' : 'живой API'}</Text>
          </View>
          <View style={s.metaRow}>
            <Text style={s.metaKey}>Аккаунт</Text>
            <Text style={s.metaValue}>@{user?.username ?? 'guest'}</Text>
          </View>
        </View>
        <Pressable style={s.link} onPress={() => router.push('/(tabs)/profile')}>
          <Text style={s.linkText}>Оформление профиля</Text>
          <Ionicons name="arrow-forward" size={14} color={palette.cyan} />
        </Pressable>
      </Card>

      <Card>
        <CardHead icon="log-out-outline" title="Сеанс" sub="Выйти на этом устройстве." />
        {!isDemo ? (
          <Button title="Выйти из аккаунта" size="sm" variant="ghost" icon="log-out-outline" onPress={confirmLogout} />
        ) : (
          <Button title="Выйти из демо" size="sm" variant="ghost" icon="log-out-outline" onPress={confirmLogout} />
        )}
        <Text style={s.note}>
          {isDemo
            ? 'Демо-записи и лайки живут на устройстве. После выхода лента вернётся к стартовому набору.'
            : 'API хранит имя и био. Приватность, тема и двухфакторка — локально, до появления эндпоинтов.'}
        </Text>
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  card: {
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radius.tile,
    backgroundColor: 'rgba(18, 12, 46, 0.74)',
    gap: spacing.md,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  cardIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: 'rgba(99, 230, 255, 0.07)',
  },
  cardTitle: { color: palette.ink, fontFamily: fonts.display, fontSize: 13.5 },
  cardSub: { color: palette.inkMuted, fontFamily: fonts.body, fontSize: 11.5, lineHeight: 16 },
  form: { gap: spacing.md, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: palette.line },
  themes: { flexDirection: 'row', gap: spacing.md },
  themeCard: {
    flex: 1,
    padding: 10,
    gap: 6,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radius.field,
    backgroundColor: 'rgba(7, 4, 28, 0.4)',
  },
  themeCardActive: { borderColor: palette.lineCyan, backgroundColor: 'rgba(99, 230, 255, 0.06)' },
  themePreview: {
    height: 72,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: palette.line,
  },
  starDot: {
    position: 'absolute',
    left: 18,
    top: 14,
    width: 2,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#FFFFFF',
    opacity: 0.8,
  },
  themeName: { color: palette.ink, fontFamily: fonts.semibold, fontSize: 12.5 },
  themeHint: { color: palette.inkFaint, fontFamily: fonts.body, fontSize: 10.5, lineHeight: 14 },
  meta: { gap: 10 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  metaKey: { color: palette.inkMuted, fontFamily: fonts.body, fontSize: 12 },
  metaValue: { color: palette.inkDim, fontFamily: fonts.medium, fontSize: 12 },
  link: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: palette.line,
  },
  linkText: { color: palette.cyan, fontFamily: fonts.medium, fontSize: 12.5 },
  note: { color: palette.inkFaint, fontFamily: fonts.body, fontSize: 10.5, lineHeight: 16 },
});
