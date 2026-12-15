import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { isApiMode } from '../api/config';
import { AuthCard } from '../components/AuthCard';
import { AuthLayout } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { IntroBackdrop } from '../components/IntroBackdrop';
import { Notice } from '../components/Notice';
import { confirmEmailToken } from '../logic/authStub';
import './auth-form.css';
import './verify.css';

type State = 'checking' | 'ok' | 'error' | 'missing' | 'demo';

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
    title: 'В ссылке нет токена',
    lead: 'Скопируйте ссылку из письма целиком или вернитесь к регистрации.',
  },
  demo: {
    eyebrow: 'демо',
    title: 'Подтверждение кодом',
    lead: 'В демо-режиме почта подтверждается 6-значным кодом, а не ссылкой.',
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
    if (!isApiMode) return 'demo';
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
      <IntroBackdrop controls={false} />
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
              <Button wide size="lg" onClick={() => navigate('/register')}>
                К регистрации
              </Button>
            )}

            {state === 'error' && (
              <>
                <Notice tone="danger" icon="shield" title="Подтверждение не прошло">
                  Возможно, ссылка истекла. Запросите новое письмо или вставьте ссылку
                  на экране подтверждения.
                </Notice>
                <Button wide size="lg" onClick={() => navigate('/verify')}>
                  Ввести ссылку вручную
                </Button>
              </>
            )}

            {state === 'demo' && (
              <Button wide size="lg" onClick={() => navigate('/verify')}>
                Ввести код
              </Button>
            )}

            <p className="demo-note">
              <span className="demo-note__key">{isApiMode ? 'api' : 'демо'}</span>
              <span>
                {isApiMode
                  ? 'Почта подтверждается ссылкой из письма. Адрес ссылки задаёт frontend_email_confirm_url в конфиге бэкенда.'
                  : 'Код подтверждения — 123456. Письма не отправляются.'}
              </span>
            </p>
          </div>
        </AuthCard>
      </AuthLayout>
    </>
  );
}
