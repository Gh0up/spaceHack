import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { isApiMode } from '../api/config';
import { AuthCard } from '../components/AuthCard';
import { AuthLayout } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { confirmEmailToken } from '../logic/authStub';
import './auth-form.css';
import './verify.css';

type State = 'checking' | 'ok' | 'error' | 'missing';

const COPY: Record<State, { eyebrow: string; title: string; lead: string }> = {
  checking: {
    eyebrow: 'подтверждение',
    title: 'Проверяем ссылку',
    lead: 'Секунду — подтверждаем почту по ссылке из письма.',
  },
  ok: {
    eyebrow: 'готово',
    title: 'Почта подтверждена',
    lead: 'Аккаунт готов. Теперь можно войти в ленту.',
  },
  error: {
    eyebrow: 'подтверждение',
    title: 'Ссылка не подошла',
    lead: 'Ссылка могла истечь или уже использована.',
  },
  missing: {
    eyebrow: 'подтверждение',
    title: 'Подтверждение почты',
    lead: 'Введите 6-значный код из письма — или запросите новое письмо.',
  },
};

/**
 * Переход по ссылке из письма: бэкенд формирует
 * `…/confirm-email?token=…` (settings.frontend_email_confirm_url).
 * Экран сам подтверждает почту, чтобы ссылка из письма работала в один клик.
 */
export function ConfirmEmailPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';
  const [state, setState] = useState<State>(() => {
    if (!isApiMode) return 'missing';
    return token ? 'checking' : 'missing';
  });
  const started = useRef<Promise<void> | null>(null);

  useEffect(() => {
    if (!isApiMode || !token) return;
    started.current ??= (async () => {
      const result = await confirmEmailToken(token);
      setState(result === 'ok' ? 'ok' : 'error');
    })();
  }, [token]);

  const copy = COPY[state];

  return (
    <>
      <AuthLayout>
        <AuthCard eyebrow={copy.eyebrow} title={copy.title} lead={copy.lead}>
          <div className="verify-result">
            {state === 'ok' && (
              <>
                <span className="verify-result__icon">
                  <Icon name="check" size={30} />
                </span>
                <Button wide size="lg" icon="arrow-right" onClick={() => navigate('/login')}>
                  Войти в аккаунт
                </Button>
              </>
            )}

            {state === 'checking' && (
              <p className="verify-result__text">Подтверждаем почту…</p>
            )}

            {state === 'missing' && (
              <Button wide size="lg" onClick={() => navigate('/verify')}>
                Ввести код из письма
              </Button>
            )}

            {state === 'error' && (
              <>
                <Notice tone="danger" icon="shield" title="Подтверждение не прошло">
                  Возможно, ссылка истекла. Введите код из письма или запросите новое письмо.
                </Notice>
                <Button wide size="lg" onClick={() => navigate('/verify')}>
                  Ввести код из письма
                </Button>
              </>
            )}
          </div>
        </AuthCard>
      </AuthLayout>
    </>
  );
}
