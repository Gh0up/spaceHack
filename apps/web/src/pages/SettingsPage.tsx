import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { TextField } from '../components/TextField';
import { isApiMode } from '../api/config';
import { changePassword, logoutSession } from '../logic/authStub';
import { PASSWORD_MAX, PASSWORD_MIN, analyzePassword } from '../logic/passwordRules';
import { fetchProfile, getCurrentUser, updateProfile } from '../logic/socialStub';
import './settings.css';

type Theme = 'space' | 'quiet';

const THEME_KEY = 'spacehack.theme';
const TWO_FA_KEY = 'spacehack.twofa';
const VERSION = '0.1.0';

function readTheme(): Theme {
  try {
    return window.localStorage.getItem(THEME_KEY) === 'quiet' ? 'quiet' : 'space';
  } catch {
    return 'space';
  }
}

/**
 * Настройки: безопасность, тема и сведения о сборке.
 * Приватность и двухфакторка пока демо-уровня — API их не хранит.
 */
export function SettingsPage() {
  const navigate = useNavigate();
  const current = getCurrentUser();

  const [theme, setTheme] = useState<Theme>(readTheme);
  const [twoFA, setTwoFA] = useState(() => {
    try {
      return window.localStorage.getItem(TWO_FA_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [privacy, setPrivacy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [password, setPassword] = useState({ current: '', next: '', repeat: '' });
  const [passwordResult, setPasswordResult] = useState<{ error?: string; done?: boolean }>({});

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // приватный режим — тема живёт до перезагрузки
    }
  }, [theme]);

  useEffect(() => {
    let alive = true;
    void fetchProfile('me')
      .then((data) => {
        if (alive && data) setPrivacy(data.settings.isPrivate);
      })
      .catch(() => {
        // профиль настроек недоступен — остаёмся на локальном состоянии
      });
    return () => {
      alive = false;
    };
  }, []);

  const flash = (message: string) => {
    setSaved(message);
    window.setTimeout(() => setSaved(null), 3200);
  };

  const togglePrivacy = async () => {
    if (busy) return;
    const next = !privacy;
    setPrivacy(next);
    setBusy(true);
    try {
      const data = await fetchProfile('me');
      await updateProfile({
        name: current.name,
        bio: current.bio,
        location: current.location,
        isPrivate: next,
        style: data?.settings.style,
      });
      flash(next ? 'Профиль закрыт: посты видят только друзья.' : 'Профиль снова открыт.');
    } catch {
      flash('Не удалось изменить приватность профиля.');
    } finally {
      setBusy(false);
    }
  };

  const toggleTwoFA = () => {
    const next = !twoFA;
    setTwoFA(next);
    try {
      window.localStorage.setItem(TWO_FA_KEY, next ? '1' : '0');
    } catch {
      // ignore
    }
  };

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
        if (isApiMode) {
          await logoutSession();
          navigate('/login');
        }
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
          <p className="settings__sub">Безопасность, оформление и сборка приложения.</p>
        </header>

        {saved && <Notice tone="success">{saved}</Notice>}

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

          {!isApiMode && (
          <button
            type="button"
            role="switch"
            aria-checked={privacy}
            className={
              privacy
                ? 'profile-edit__switch-row profile-edit__switch-row--on'
                : 'profile-edit__switch-row'
            }
            onClick={() => void togglePrivacy()}
            disabled={busy}
          >
            <span className="profile-edit__switch" aria-hidden="true">
              <span className="profile-edit__switch-knob" />
            </span>
            <span className="profile-edit__switch-copy">
              <span className="profile-edit__switch-title">Закрытый профиль</span>
              <span className="profile-edit__switch-hint">
                Посты, друзья и статистика видны только друзьям. Остальные увидят
                заглушку и смогут отправить заявку.
              </span>
            </span>
          </button>
          )}

          {!isApiMode && (
          <button
            type="button"
            role="switch"
            aria-checked={twoFA}
            className={
              twoFA
                ? 'profile-edit__switch-row profile-edit__switch-row--on'
                : 'profile-edit__switch-row'
            }
            onClick={toggleTwoFA}
          >
            <span className="profile-edit__switch" aria-hidden="true">
              <span className="profile-edit__switch-knob" />
            </span>
            <span className="profile-edit__switch-copy">
              <span className="profile-edit__switch-title">Двухфакторная защита</span>
              <span className="profile-edit__switch-hint">
                Код при входе с нового устройства. В демо переключатель только
                запоминается.
              </span>
            </span>
          </button>
          )}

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
                {isApiMode
                  ? 'Пароль обновлён. Войдите снова с новым паролем.'
                  : 'Пароль обновлён в демо-режиме.'}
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
              <Icon name="sparkles" size={18} />
            </span>
            <div>
              <h2 className="settings__card-title">Тема</h2>
              <p className="settings__card-sub">Фон приложения и насыщенность космоса.</p>
            </div>
          </div>

          <div className="settings__theme">
            <button
              type="button"
              className={
                theme === 'space' ? 'settings__theme-card settings__theme-card--active' : 'settings__theme-card'
              }
              onClick={() => setTheme('space')}
              aria-pressed={theme === 'space'}
            >
              <span className="settings__theme-preview settings__theme-preview--space" aria-hidden="true" />
              <span className="settings__theme-name">Космос</span>
              <span className="settings__theme-hint">звёзды, туманности, орбиты</span>
            </button>
            <button
              type="button"
              className={
                theme === 'quiet' ? 'settings__theme-card settings__theme-card--active' : 'settings__theme-card'
              }
              onClick={() => setTheme('quiet')}
              aria-pressed={theme === 'quiet'}
            >
              <span className="settings__theme-preview settings__theme-preview--quiet" aria-hidden="true" />
              <span className="settings__theme-name">Тишина</span>
              <span className="settings__theme-hint">ровный тёмный фон без звёзд</span>
            </button>
          </div>
        </section>

        <section className="settings__card">
          <div className="settings__card-head">
            <span className="settings__card-icon" aria-hidden="true">
              <Icon name="code" size={18} />
            </span>
            <div>
              <h2 className="settings__card-title">Сборка</h2>
              <p className="settings__card-sub">Версия и режим данных.</p>
            </div>
          </div>

          <dl className="settings__meta">
            <div>
              <dt>Версия</dt>
              <dd>spaceHack {VERSION}</dd>
            </div>
            <div>
              <dt>Режим</dt>
              <dd>{isApiMode ? 'живой API' : 'демо без бэкенда'}</dd>
            </div>
            <div>
              <dt>Аккаунт</dt>
              <dd>@{current.username}</dd>
            </div>
          </dl>

          <div className="settings__links">
            <Link className="settings__link" to="/logic-contract">
              Контракт логики
              <Icon name="arrow-right" size={14} />
            </Link>
            <Link className="settings__link" to="/me">
              Оформление профиля
              <Icon name="arrow-right" size={14} />
            </Link>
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
          {isApiMode && (
            <p className="settings__note">
              Профиль, друзья, лайки, комментарии и карточки синхронизируются с API.
            </p>
          )}
        </section>
      </div>
    </AppShell>
  );
}
