import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { TextField } from '../components/TextField';
import { changePassword, logoutSession } from '../logic/authStub';
import { PASSWORD_MAX, PASSWORD_MIN, analyzePassword } from '../logic/passwordRules';
import { applyTheme, readTheme, type Theme } from '../logic/theme';
import './settings.css';

const THEME_OPTIONS: { key: Theme; name: string; hint: string }[] = [
  { key: 'light', name: 'Светлая', hint: 'бумага и графит' },
  { key: 'dark', name: 'Тёмная', hint: 'ночная орбита' },
  { key: 'gray', name: 'Серая', hint: 'тихий графит' },
];

export function SettingsPage() {
  const navigate = useNavigate();

  const [theme, setTheme] = useState<Theme>(readTheme);
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState({ current: '', next: '', repeat: '' });
  const [passwordResult, setPasswordResult] = useState<{ error?: string; done?: boolean }>({});

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const handlePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password.next !== password.repeat) {
      setPasswordResult({ error: 'Новый пароль и подтверждение не совпадают.' });
      return;
    }
    if (!analyzePassword(password.next).baseValid) {
      setPasswordResult({
        error: `Пароль ${PASSWORD_MIN}–${PASSWORD_MAX} символов: буквы, цифры и спецсимвол.`,
      });
      return;
    }
    if (!password.current) {
      setPasswordResult({ error: 'Введите текущий пароль.' });
      return;
    }

    setBusy(true);
    try {
      const result = await changePassword(password.current, password.next);
      if (result === 'ok') {
        setPasswordResult({ done: true });
        setPassword({ current: '', next: '', repeat: '' });
        await logoutSession();
        navigate('/login');
        return;
      }
      setPasswordResult({
        error:
          result === 'invalid_code'
            ? 'Текущий пароль неверный.'
            : 'Не удалось сменить пароль. Попробуйте ещё раз.',
      });
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await logoutSession();
    navigate('/');
  };

  return (
    <AppShell>
      <div className="settings">
        <header className="settings__head">
          <h1 className="settings__title">Настройки</h1>
          <p className="settings__sub">Безопасность и оформление интерфейса.</p>
        </header>

        <section className="settings__card" id="security">
          <div className="settings__card-head">
            <span className="settings__card-icon" aria-hidden="true">
              <Icon name="shield" size={18} />
            </span>
            <div>
              <h2 className="settings__card-title">Безопасность</h2>
              <p className="settings__card-sub">Кто видит профиль и как защищён вход.</p>
            </div>
          </div>

          <form className="settings__form" onSubmit={handlePassword}>
            <h3 className="settings__form-title">Смена пароля</h3>
            <div className="settings__fields">
              <TextField
                label="Текущий пароль"
                type="password"
                value={password.current}
                onChange={(event) => setPassword({ ...password, current: event.target.value })}
                autoComplete="current-password"
                revealable
              />
              <TextField
                label="Новый пароль"
                type="password"
                value={password.next}
                onChange={(event) => setPassword({ ...password, next: event.target.value })}
                autoComplete="new-password"
                hint={`${PASSWORD_MIN}–${PASSWORD_MAX} символа, буквы, цифры и спецсимвол.`}
                revealable
              />
              <TextField
                label="Повторите новый пароль"
                type="password"
                value={password.repeat}
                onChange={(event) => setPassword({ ...password, repeat: event.target.value })}
                autoComplete="new-password"
                error={
                  password.repeat && password.next !== password.repeat
                    ? 'Пароли не совпадают.'
                    : null
                }
                revealable
              />
            </div>
            {passwordResult.error && (
              <p className="settings__error" role="alert">{passwordResult.error}</p>
            )}
            {passwordResult.done && (
              <p className="settings__done" role="status">
                Пароль обновлён. Войдите снова с новым паролем.
              </p>
            )}
            <Button type="submit" size="sm" disabled={busy}>
              Сменить пароль
            </Button>
          </form>
        </section>

        <section className="settings__card">
          <div className="settings__card-head">
            <span className="settings__card-icon" aria-hidden="true">
              <Icon name="user" size={18} />
            </span>
            <div>
              <h2 className="settings__card-title">Профиль</h2>
              <p className="settings__card-sub">Имя, аватар и описание в ленте и профиле.</p>
            </div>
          </div>

          <div className="settings__links">
            <Link className="settings__link" to="/me">
              Редактировать профиль
              <Icon name="arrow-right" size={14} />
            </Link>
          </div>
        </section>

        <section className="settings__card">
          <div className="settings__card-head">
            <span className="settings__card-icon" aria-hidden="true">
              <Icon name="sparkles" size={18} />
            </span>
            <div>
              <h2 className="settings__card-title">Тема</h2>
              <p className="settings__card-sub">Светлая, тёмная или серая поверхность интерфейса.</p>
            </div>
          </div>

          <div className="settings__theme">
            {THEME_OPTIONS.map((option) => (
              <button
                key={option.key}
                type="button"
                className={
                  theme === option.key
                    ? 'settings__theme-card settings__theme-card--active'
                    : 'settings__theme-card'
                }
                onClick={() => setTheme(option.key)}
                aria-pressed={theme === option.key}
              >
                <span
                  className={`settings__theme-preview settings__theme-preview--${option.key}`}
                  aria-hidden="true"
                />
                <span className="settings__theme-name">{option.name}</span>
                <span className="settings__theme-hint">{option.hint}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="settings__card settings__card--session">
          <div className="settings__card-head">
            <span className="settings__card-icon" aria-hidden="true">
              <Icon name="logout" size={18} />
            </span>
            <div>
              <h2 className="settings__card-title">Сеанс</h2>
              <p className="settings__card-sub">Выйти на всех экранах этого браузера.</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" icon="logout" iconSide="left" onClick={() => void logout()}>
            Выйти из аккаунта
          </Button>
          <p className="settings__note">
            Профиль, друзья, лайки, комментарии и карточки синхронизируются с API.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
