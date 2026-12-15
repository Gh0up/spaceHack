import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AuthCard } from '../components/AuthCard';
import { AuthLayout } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { IntroBackdrop } from '../components/IntroBackdrop';
import { Notice } from '../components/Notice';
import { OtpInput } from '../components/OtpInput';
import { confirmEmailCode, resendEmailCode } from '../logic/authStub';
import './auth-form.css';
import './verify.css';

interface LocationState {
  email?: string;
  name?: string;
}

const PENDING_EMAIL_KEY = 'spacehack.pendingEmail';

export function VerifyPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState | null;
  // Почту из шага регистрации держим и в sessionStorage: иначе обновление
  // страницы на экране кода теряет адрес и возвращает на регистрацию.
  const email = state?.email ?? window.sessionStorage.getItem(PENDING_EMAIL_KEY) ?? '';

  useEffect(() => {
    if (state?.email) window.sessionStorage.setItem(PENDING_EMAIL_KEY, state.email);
  }, [state?.email]);

  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [seconds, setSeconds] = useState(60);
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (verified) return;
    const timer = window.setInterval(() => {
      setSeconds((current) => (current > 0 ? current - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [verified]);

  if (!email) return <Navigate to="/register" replace />;

  const verify = async (value: string) => {
    if (loading || value.length < 6) return;
    setLoading(true);
    setError(null);
    setInvalid(false);

    const result = await confirmEmailCode(value);
    setLoading(false);

    if (result === 'ok') {
      window.sessionStorage.removeItem(PENDING_EMAIL_KEY);
      setVerified(true);
      return;
    }

    setInvalid(true);
    setError('Неверный код. Проверьте цифры и попробуйте ещё раз.');
  };

  const resend = async () => {
    if (seconds > 0) return;
    await resendEmailCode(email);
    setResent(true);
    setSeconds(60);
    setError(null);
    setInvalid(false);
    setCode('');
  };

  if (verified) {
    return (
      <>
        <IntroBackdrop controls={false} />
        <AuthLayout>
          <AuthCard
            eyebrow="готово"
            title="Почта подтверждена"
            lead={`Аккаунт ${email} готов. Теперь можно войти.`}
          >
            <div className="verify-result">
              <span className="verify-result__icon">
                <Icon name="check" size={30} />
              </span>
              <p className="verify-result__text">
                {state?.name ? `${state.name}, добро пожаловать на орбиту.` : 'Добро пожаловать на орбиту.'}
              </p>
              <Button wide size="lg" icon="arrow-right" onClick={() => navigate('/login', { state: { email } })}>
                Войти в аккаунт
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
          corner={
            <Button
              variant="quiet"
              size="sm"
              icon="arrow-left"
              iconSide="left"
              onClick={() => navigate('/register', { state: { email } })}
            >
              Изменить почту
            </Button>
          }
          eyebrow="подтверждение"
          title="Код из письма"
          lead={`Мы отправили 6 цифр на ${email}. Введите их — по одной в каждую ячейку.`}
        >
          <div className="verify">
            <OtpInput
              label="Код подтверждения из письма"
              value={code}
              invalid={invalid}
              autoFocus
              disabled={loading}
              onChange={(value) => {
                setCode(value);
                setInvalid(false);
                setError(null);
              }}
              onComplete={(value) => void verify(value)}
            />

            {error && (
              <Notice tone="danger" icon="shield" title="Код не подошёл">
                {error}
              </Notice>
            )}

            {resent && !error && (
              <Notice tone="success" icon="mail" title="Код отправлен повторно">
                Проверьте почту. Демо-код по-прежнему 123456.
              </Notice>
            )}

            <Button
              type="button"
              wide
              size="lg"
              loading={loading}
              disabled={code.length < 6}
              onClick={() => void verify(code)}
            >
              Подтвердить
            </Button>

            <div className="verify__resend">
              <span className="verify__resend-text">Не пришло письмо?</span>
              <button
                type="button"
                className="verify__resend-button"
                onClick={() => void resend()}
                disabled={seconds > 0}
              >
                {seconds > 0 ? `Отправить ещё раз через ${seconds} с` : 'Отправить код ещё раз'}
              </button>
            </div>

            <p className="demo-note">
              <span className="demo-note__key">демо</span>
              <span>
                Код подтверждения — <strong>123456</strong>. В реальном приложении сюда придёт
                6-значный код из письма.
              </span>
            </p>
          </div>
        </AuthCard>
      </AuthLayout>
    </>
  );
}
