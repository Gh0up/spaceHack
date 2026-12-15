import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthCard } from '../components/AuthCard';
import { AuthLayout } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { IntroBackdrop } from '../components/IntroBackdrop';
import { Notice } from '../components/Notice';
import { OtpInput } from '../components/OtpInput';
import { PasswordMeter, PasswordRules } from '../components/PasswordMeter';
import { TextField } from '../components/TextField';
import { analyzePassword, isEmail } from '../logic/passwordRules';
import { confirmRecoveryCode, requestRecoveryCode, resetPassword } from '../logic/authStub';
import { isApiMode } from '../api/config';
import './auth-form.css';
import './recover.css';

type Step = 'email' | 'code' | 'password' | 'done';

const steps: { key: Step; label: string }[] = [
  { key: 'email', label: 'Почта' },
  { key: 'code', label: 'Код' },
  { key: 'password', label: 'Пароль' },
];

export function RecoverPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const initialEmail = (location.state as { email?: string } | null)?.email ?? '';

  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [unknownEmail, setUnknownEmail] = useState(false);
  const [invalidCode, setInvalidCode] = useState(false);
  const [loading, setLoading] = useState(false);

  const analysis = analyzePassword(password);
  const activeIndex = step === 'done' ? 2 : steps.findIndex((item) => item.key === step);

  const goLogin = () => navigate('/login', { state: { email } });
  const goRegister = () => navigate('/register', { state: { email } });

  const sendCode = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setUnknownEmail(false);

    if (!email.trim()) {
      setEmailError('Введите почту');
      return;
    }
    if (!isEmail(email)) {
      setEmailError('Похоже, в почте опечатка');
      return;
    }

    setEmailError(null);
    setLoading(true);
    const result = await requestRecoveryCode(email);
    setLoading(false);

    if (result === 'email_not_registered') {
      setUnknownEmail(true);
      return;
    }

    if (result === 'unsupported') {
      setError('В текущем API восстановление пароля ещё не реализовано: нет эндпоинтов сброса.');
      return;
    }

    setStep('code');
  };

  const verifyCode = async (value: string) => {
    if (value.length < 6 || loading) return;
    setLoading(true);
    setError(null);
    const result = await confirmRecoveryCode(value);
    setLoading(false);

    if (result === 'ok') {
      setStep('password');
      return;
    }

    setInvalidCode(true);
    setError('Неверный код. Проверьте цифры и попробуйте ещё раз.');
  };

  const savePassword = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!analysis.baseValid) {
      setError('Пароль не соответствует требованиям');
      return;
    }
    if (confirm !== password) {
      setError('Пароли не совпадают');
      return;
    }

    setLoading(true);
    const result = await resetPassword(email, code, password);
    setLoading(false);

    if (result === 'ok') setStep('done');
    else setError('Код устарел. Запросите новый.');
  };

  const corner =
    step === 'email' ? (
      <Button variant="quiet" size="sm" icon="arrow-left" iconSide="left" onClick={goLogin}>
        Вспомнили пароль? Войти
      </Button>
    ) : step === 'done' ? null : (
      <Button
        variant="quiet"
        size="sm"
        icon="arrow-left"
        iconSide="left"
        onClick={() => {
          setError(null);
          setInvalidCode(false);
          setStep(step === 'code' ? 'email' : 'code');
        }}
      >
        Назад
      </Button>
    );

  if (step === 'done') {
    return (
      <>
        <IntroBackdrop controls={false} />
        <AuthLayout>
          <AuthCard
            eyebrow="готово"
            title="Пароль обновлён"
            lead={`Доступ к ${email} восстановлен. Можно возвращаться на орбиту.`}
          >
            <div className="recover-result">
              <span className="recover-result__icon">
                <Icon name="check" size={30} />
              </span>
              <Button wide size="lg" icon="arrow-right" onClick={goLogin}>
                Войти с новым паролем
              </Button>
            </div>
          </AuthCard>
        </AuthLayout>
      </>
    );
  }

  return (
    <>
      <IntroBackdrop controls={false} />
      <AuthLayout>
        <AuthCard
          corner={corner}
          eyebrow="восстановление"
          title={
            step === 'email' ? 'Вернуть доступ' : step === 'code' ? 'Код из письма' : 'Новый пароль'
          }
          lead={
            step === 'email'
              ? 'Укажите почту, на которую зарегистрирован аккаунт, — пришлём код для сброса пароля.'
              : step === 'code'
                ? `Отправили 6 цифр на ${email}. Введите их по одной.`
                : 'Придумайте новый пароль. Правила те же, что при регистрации.'
          }
        >
          <ol className="recover__steps" aria-label="Этапы восстановления">
            {steps.map((item, index) => (
              <li
                key={item.key}
                className={[
                  'recover__step',
                  index === activeIndex ? 'recover__step--active' : '',
                  index < activeIndex ? 'recover__step--done' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <span className="recover__step-index">
                  {index < activeIndex ? <Icon name="check" size={11} /> : index + 1}
                </span>
                {item.label}
              </li>
            ))}
          </ol>

          {step === 'email' && (
            <form className="auth-form" onSubmit={sendCode} noValidate>
              <TextField
                label="Почта"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@spacehack.app"
                value={email}
                error={emailError}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setEmailError(null);
                  setUnknownEmail(false);
                  setError(null);
                }}
              />

              {unknownEmail && (
                <Notice
                  tone="info"
                  icon="sparkles"
                  title="Такая почта не зарегистрирована"
                  action={<Button variant="link" onClick={goRegister}>Создать аккаунт →</Button>}
                >
                  Похоже, аккаунта ещё нет. Зарегистрируйтесь — почта перенесётся автоматически.
                </Notice>
              )}

              {error && <Notice tone="danger" title="Ошибка">{error}</Notice>}

              <Button className="auth-form__submit" type="submit" wide size="lg" loading={loading}>
                Отправить код
              </Button>

              <p className="demo-note">
                {isApiMode ? (
                  <>
                    <span className="demo-note__key">api</span>
                    <span>Сброс пароля появится вместе с эндпоинтами восстановления в API.</span>
                  </>
                ) : (
                  <>
                    <span className="demo-note__key">демо</span>
                    <span>Код восстановления — 123456. Письма не отправляются.</span>
                  </>
                )}
              </p>
            </form>
          )}

          {step === 'code' && (
            <div className="recover__code">
              <OtpInput
                label="Код восстановления из письма"
                value={code}
                invalid={invalidCode}
                disabled={loading}
                autoFocus
                onChange={(value) => {
                  setCode(value);
                  setInvalidCode(false);
                  setError(null);
                }}
                onComplete={(value) => void verifyCode(value)}
              />

              {error && (
                <Notice tone="danger" icon="shield" title="Код не подошёл">
                  {error}
                </Notice>
              )}

              <Button
                wide
                size="lg"
                loading={loading}
                disabled={code.length < 6}
                onClick={() => void verifyCode(code)}
              >
                Продолжить
              </Button>
            </div>
          )}

          {step === 'password' && (
            <form className="auth-form" onSubmit={savePassword} noValidate>
              <TextField
                label="Новый пароль"
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                value={password}
                revealable
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError(null);
                }}
                onBlur={() => setError(analysis.baseValid ? null : 'Пароль не соответствует требованиям')}
                hint="8–128 символов (как в API); желательно буквы, цифры и спецсимволы"
              />
              <PasswordMeter analysis={analysis} visible={password.length > 0} />
              <PasswordRules rules={analysis.rules} visible={password.length > 0 && !analysis.baseValid} />

              <TextField
                label="Повторите пароль"
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                value={confirm}
                revealable
                error={confirm && confirm !== password ? 'Пароли не совпадают' : null}
                onChange={(event) => setConfirm(event.target.value)}
              />

              {error && <Notice tone="danger" title="Проверьте пароль">{error}</Notice>}

              <Button className="auth-form__submit" type="submit" wide size="lg" loading={loading}>
                Сохранить пароль
              </Button>
            </form>
          )}
        </AuthCard>
      </AuthLayout>
    </>
  );
}
