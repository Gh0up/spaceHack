import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthCard } from '../components/AuthCard';
import { AuthLayout } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { IntroBackdrop } from '../components/IntroBackdrop';
import { Notice } from '../components/Notice';
import { PasswordMeter, PasswordRules } from '../components/PasswordMeter';
import { TextField } from '../components/TextField';
import { analyzePassword, isEmail, isUsername } from '../logic/passwordRules';
import { registerAccount } from '../logic/authStub';
import { isApiMode } from '../api/config';
import './auth-form.css';
import './register.css';

interface LocationState {
  email?: string;
}

export function RegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const initialEmail = (location.state as LocationState | null)?.email ?? '';

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const analysis = analyzePassword(password);
  const showPasswordFeedback = Boolean(touched.password || (submitted && password));
  const displayPreview = [firstName.trim(), lastName.trim()].filter(Boolean).join(' ');

  const firstNameError = (submitted || touched.firstName) && !firstName.trim() ? 'Как вас зовут?' : null;

  const usernameError = (submitted || touched.username)
    ? !username.trim()
      ? 'Придумайте логин'
      : !isUsername(username)
        ? '3–50 символов: латиница, цифры и подчёркивание'
        : null
    : null;

  const emailError = (submitted || touched.email)
    ? !email.trim()
      ? 'Введите почту'
      : !isEmail(email)
        ? 'Похоже, в почте опечатка'
        : null
    : null;

  const passwordError = showPasswordFeedback && !analysis.baseValid
    ? 'Пароль не соответствует требованиям'
    : null;

  const confirmError = (submitted || touched.confirm)
    ? !confirm
      ? 'Повторите пароль'
      : confirm !== password
        ? 'Пароли не совпадают'
        : null
    : null;

  const markTouched = (field: string) => setTouched((current) => ({ ...current, [field]: true }));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    setServerError(null);

    const valid =
      Boolean(firstName.trim()) &&
      isUsername(username) &&
      isEmail(email) &&
      analysis.baseValid &&
      confirm === password;
    if (!valid) return;

    setLoading(true);
    const result = await registerAccount({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      username: username.trim(),
      email: email.trim(),
      password,
    });
    setLoading(false);

    if (result.kind === 'ok') {
      navigate('/verify', { state: { email: email.trim(), name: firstName.trim() } });
      return;
    }

    if (result.kind === 'email_taken') {
      setServerError('Эта почта уже занята. Войдите или восстановите пароль.');
      return;
    }

    if (result.kind === 'taken') {
      setServerError('Почта или логин уже заняты. Попробуйте войти или сменить логин.');
      return;
    }

    if (result.kind === 'error') {
      setServerError(result.message);
      return;
    }

    setServerError('Этот логин уже занят. Придумайте другой.');
    setTouched((current) => ({ ...current, username: true }));
  };

  const goLogin = () => navigate('/login', { state: { email } });

  return (
    <>
      <IntroBackdrop controls={false} />
      <AuthLayout>
        <AuthCard
          corner={
            <Button variant="quiet" size="sm" icon="arrow-left" iconSide="left" onClick={goLogin}>
              Уже есть аккаунт? Войти
            </Button>
          }
          eyebrow="регистрация"
          title="Собрать свой экипаж"
          lead={
            isApiMode
              ? 'Заполните профиль — и мы отправим на почту ссылку подтверждения.'
              : 'Заполните профиль — и мы отправим на почту 6-значный код подтверждения.'
          }
        >
          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="auth-form__row auth-form__row--split">
              <TextField
                label="Имя"
                autoComplete="given-name"
                placeholder="Иван"
                value={firstName}
                error={firstNameError}
                onChange={(event) => setFirstName(event.target.value)}
                onBlur={() => markTouched('firstName')}
              />
              <TextField
                label="Фамилия"
                optional
                autoComplete="family-name"
                placeholder="Петров"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
              />
            </div>

            <p className="register__preview">
              Другие увидят: <span>{displayPreview || 'Имя Фамилия'}</span>
            </p>

            <TextField
              label="Логин"
              prefix="@"
              autoComplete="username"
              placeholder="cosmonaut"
              value={username}
              error={usernameError}
              onChange={(event) => setUsername(event.target.value.replace(/\s/g, ''))}
              onBlur={() => markTouched('username')}
              hint="Уникальный: 3–50 символов, латиница, цифры и подчёркивание"
            />

            <TextField
              label="Почта"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@spacehack.app"
              value={email}
              error={emailError}
              onChange={(event) => setEmail(event.target.value)}
              onBlur={() => markTouched('email')}
              hint={
                isApiMode
                  ? 'На неё придёт ссылка подтверждения'
                  : 'На неё придёт 6-значный код подтверждения'
              }
            />

            <div className="register__password">
              <TextField
                label="Пароль"
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                value={password}
                revealable
                error={passwordError}
                onChange={(event) => setPassword(event.target.value)}
                onBlur={() => markTouched('password')}
                maxLength={128}
                hint="8–128 символов (как в API); желательно буквы, цифры и спецсимволы"
              />
              <PasswordMeter analysis={analysis} visible={password.length > 0} />
              <PasswordRules rules={analysis.rules} visible={showPasswordFeedback && !analysis.baseValid} />
            </div>

            <TextField
              label="Повторите пароль"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirm}
              revealable
              error={confirmError}
              onChange={(event) => setConfirm(event.target.value)}
              onBlur={() => markTouched('confirm')}
              maxLength={128}
            />

            {serverError && (
              <Notice
                tone="danger"
                icon="shield"
                title="Не удалось создать аккаунт"
                action={<Button variant="link" onClick={goLogin}>Перейти ко входу →</Button>}
              >
                {serverError}
              </Notice>
            )}

            <Button className="auth-form__submit" type="submit" wide size="lg" loading={loading}>
              Создать аккаунт
            </Button>

            <p className="auth-form__note">
              {isApiMode
                ? 'Аккаунт создаётся в FastAPI. Подтверждение почты — по ссылке из письма: вставьте её на следующем шаге.'
                : 'Нажимая «Создать аккаунт», вы соглашаетесь с правилами прототипа. Это демо: письмо не отправляется, код подтверждения — 123456.'}
            </p>
          </form>
        </AuthCard>
      </AuthLayout>
    </>
  );
}
