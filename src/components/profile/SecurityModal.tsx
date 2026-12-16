import { useEffect, useState } from 'react';
/* eslint-disable react-hooks/set-state-in-effect -- поля очищаются при открытии листа */
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { Sheet } from '../ui/Sheet';
import { SwitchRow } from '../ui/SwitchRow';
import { Notice } from '../ui/Notice';
import { usePrefsStore } from '../../store/usePrefsStore';
import { PASSWORD_HINT, passwordValid } from '../../logic/password';
import { fonts, palette, spacing } from '../../theme/tokens';

/** Безопасность профиля: закрытый профиль, двухфакторка и смена пароля. */
export function SecurityModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const privateProfile = usePrefsStore((state) => state.privateProfile);
  const twoFactor = usePrefsStore((state) => state.twoFactor);
  const setPrivateProfile = usePrefsStore((state) => state.setPrivateProfile);
  const setTwoFactor = usePrefsStore((state) => state.setTwoFactor);

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setCurrent('');
    setNext('');
    setRepeat('');
    setError(null);
    setDone(false);
  }, [visible]);

  const submit = () => {
    setDone(false);
    if (next !== repeat) {
      setError('Новый пароль и подтверждение не совпадают.');
      return;
    }
    if (!passwordValid(next)) {
      setError(PASSWORD_HINT);
      return;
    }
    if (!current) {
      setError('Введите текущий пароль.');
      return;
    }
    setError(null);
    setDone(true);
    setCurrent('');
    setNext('');
    setRepeat('');
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Безопасность"
      subtitle="Доступ к профилю и защита входа."
    >
      <SwitchRow
        value={privateProfile}
        onToggle={() => setPrivateProfile(!privateProfile)}
        title="Закрытый профиль"
        hint="Посты, друзья и статистика видны только друзьям. Новые люди увидят заглушку и смогут отправить заявку."
      />

      <SwitchRow
        value={twoFactor}
        onToggle={() => setTwoFactor(!twoFactor)}
        title="Двухфакторная защита"
        hint="Код из приложения при каждом входе с нового устройства."
      />
      <Text style={s.hint}>
        Демо: переключатели запоминаются на устройстве. API пока не умеет двухфакторный вход.
      </Text>

      <View style={s.form}>
        <Text style={s.formTitle}>Смена пароля</Text>
        <Field label="Текущий пароль" value={current} onChangeText={setCurrent} secure placeholder="••••••••" />
        <Field
          label="Новый пароль"
          value={next}
          onChangeText={setNext}
          secure
          hint={PASSWORD_HINT}
          placeholder="••••••••"
        />
        <Field
          label="Повторите новый пароль"
          value={repeat}
          onChangeText={setRepeat}
          secure
          error={repeat && next !== repeat ? 'Пароли не совпадают.' : null}
          placeholder="••••••••"
        />
        {error ? <Notice tone="danger">{error}</Notice> : null}
        {done ? (
          <Notice tone="success">
            Пароль обновлён в демо-режиме. Настоящий API смену пароля пока не поддерживает.
          </Notice>
        ) : null}
        <Button title="Сменить пароль" size="sm" onPress={submit} />
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  hint: { color: palette.inkFaint, fontFamily: fonts.body, fontSize: 11, lineHeight: 16 },
  form: {
    gap: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: palette.line,
  },
  formTitle: { color: palette.ink, fontFamily: fonts.display, fontSize: 13 },
});
