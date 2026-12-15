import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthCard } from '../components/AuthCard';
import { AuthLayout } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { Notice } from '../components/Notice';
import { TextField } from '../components/TextField';
import { isApiMode } from '../api/config';
import { isEmail } from '../logic/passwordRules';
import { loginWithEmail } from '../logic/authStub';
import './auth-form.css';
import './login.css';

interface LocationState {
  email?: string;
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const initialEmail = (location.state as LocationState | null)?.email ?? '';

  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [unknownEmail, setUnknownEmail] = useState(false);
  const [loading, setLoading] = useState(false);
  const [launching, setLaunching] = useState(false);
  const launchTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(launchTimer.current), []);

  const resetFeedback = () => {
    setFeedback(null);
    setUnknownEmail(false);
    setErrors({});
  };

  const validate = () => {
    const next: { email?: string; password?: string } = {};
    if (!email.trim()) next.email = 'Введите почту';
    else if (!isEmail(email)) next.email = 'Похоже, в почте опечатка';
    if (!password) next.password = 'Введите пароль';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFeedback(null);
    if (!validate()) return;

    setLoading(true);
    const result = await loginWithEmail(email, password);
    setLoading(false);

    if (result.kind === 'ok') {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        navigate('/feed');
        return;
      }
      // Короткая «стыковка»: карточка уходит в варп, лента проявляется.
      setLaunching(true);
      launchTimer.current = window.setTimeout(() => navigate('/feed'), 1250);
      return;
    }

    if (result.kind === 'email_not_registered') {
      setUnknownEmail(true);
      return;
    }

    if (result.kind === 'invalid_credentials') {
      setFeedback('Неверная почта или пароль. Проверьте данные или создайте аккаунт.');
      return;
    }

    if (result.kind === 'error') {
      setFeedback(result.message);
      return;
    }

    setFeedback('Неверный пароль. Проверьте раскладку и попробуйте ещё раз.');
  };

  const goRegister = () => navigate('/register', { state: { email } });

  // «Предстартовая проверка»: полоска заполняется по мере ввода данных.
  const fuel =
    (isEmail(email) ? 50 : email.trim() ? 22 : 0) + (password.length >= 8 ? 50 : password ? 28 : 0);

  return (
    <>
      <AuthLayout>
        <AuthCard
          className={launching ? 'auth-card--launch' : undefined}
          corner={
            unknownEmail ? null : (
              <Button variant="quiet" size="sm" icon="arrow-right" onClick={goRegister}>
                Зарегистрироваться?
              </Button>
            )
          }
          eyebrow="вход"
          title="С возвращением"
          lead="Введите почту и пароль — вернём вас на орбиту."
        >
          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="login-fuel" aria-hidden="true">
              <div className="login-fuel__head">
                <span className="login-fuel__label">предстартовая проверка</span>
                <span className="login-fuel__value">{fuel}%</span>
              </div>
              <span className="login-fuel__track">
                <span className="login-fuel__fill" style={{ width: `${fuel}%` }} />
              </span>
            </div>

            <TextField
              label="Почта"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@spacehack.app"
              value={email}
              error={errors.email}
              onChange={(event) => {
                setEmail(event.target.value);
                resetFeedback();
              }}
            />

            <TextField
              label="Пароль"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              revealable
              error={errors.password}
              onChange={(event) => {
                setPassword(event.target.value);
                resetFeedback();
              }}
            />

            {feedback && (
              <Notice tone="danger" icon="shield" title="Не удалось войти">
                {feedback}
              </Notice>
            )}

            {unknownEmail ? (
              <div className="login__register-cta">
                <p className="login__register-text">
                  Эта почта ещё не зарегистрирована. Создайте аккаунт — почту перенесём автоматически.
                </p>
                <Button wide variant="ghost" icon="arrow-right" onClick={goRegister}>
                  Зарегистрироваться?
                </Button>
              </div>
            ) : (
              <p className="login__forgot">
                Забыли пароль?{' '}
                <Link className="link" to="/recover" state={{ email }}>
                  Восстановить?
                </Link>
              </p>
            )}

            <Button
              className="auth-form__submit"
              type="submit"
              wide
              size="lg"
              loading={loading || launching}
            >
              Войти
            </Button>
          </form>

          <p className="demo-note">
            {isApiMode ? (
              <>
                <span className="demo-note__key">api</span>
                <span>
                  Вход идёт в FastAPI. Нужен запущенный бэкенд и подтверждённая почта —
                  демо-аккаунты работают только в демо-режиме.
                </span>
              </>
            ) : (
              <>
                <span className="demo-note__key">демо</span>
                <span>
                  demo@spacehack.app / Space#2026 — вход без бэкенда. Логика подменена
                  заглушкой в <code>src/logic/authStub.ts</code>.
                </span>
              </>
            )}
          </p>
        </AuthCard>
      </AuthLayout>

      {launching && (
        <div className="login-launch" role="status" aria-live="assertive">
          <span className="login-launch__warp" aria-hidden="true">
            {Array.from({ length: 14 }, (_, index) => (
              <span
                className="login-launch__streak"
                key={index}
                style={{ '--i': index } as CSSProperties}
              />
            ))}
          </span>
          <span className="login-launch__core" aria-hidden="true" />
          <span className="login-launch__emblem" aria-hidden="true">
            <span className="login-launch__planet" />
            <span className="login-launch__orbit" />
          </span>
          <span className="login-launch__flash" aria-hidden="true" />
          <span className="login-launch__ring" aria-hidden="true" />
          <span className="login-launch__ring login-launch__ring--late" aria-hidden="true" />
          <p className="login-launch__label">Стыковка с орбитой…</p>
          <span className="login-launch__progress" aria-hidden="true" />
        </div>
      )}
    </>
  );
}
