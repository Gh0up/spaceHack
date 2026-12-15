import { useEffect, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { isApiMode } from '../api/config';
import { SESSION_EXPIRED_EVENT, tokenStore } from '../api/tokens';
import type { IconName } from './Icon';
import { Icon } from './Icon';
import { Brand } from './Brand';
import { Avatar } from './Avatar';
import { getCurrentUser } from '../logic/socialStub';
import { logoutSession } from '../logic/authStub';
import './app-shell.css';

/**
 * Каркас авторизованной части: верхняя панель на десктопе,
 * нижние вкладки на телефоне. Фон статичный (без видео и размытий),
 * чтобы лента скроллилась без перерисовки полноэкранных слоёв.
 */

interface NavItem {
  key: 'feed' | 'friends' | 'cards' | 'profile';
  to: string;
  label: string;
  icon: IconName;
}

const NAV: NavItem[] = [
  { key: 'feed', to: '/feed', label: 'Лента', icon: 'feed' },
  { key: 'friends', to: '/friends', label: 'Друзья', icon: 'users' },
  { key: 'cards', to: '/cards', label: 'Карточки', icon: 'cards' },
  { key: 'profile', to: '/me', label: 'Профиль', icon: 'user' },
];

function activeKey(pathname: string): NavItem['key'] {
  if (pathname.startsWith('/friends')) return 'friends';
  if (pathname.startsWith('/cards')) return 'cards';
  if (pathname.startsWith('/me') || pathname.startsWith('/profile')) return 'profile';
  return 'feed';
}

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const active = activeKey(pathname);
  const user = getCurrentUser();

  useEffect(() => {
    const onExpired = () => navigate('/login', { replace: true });
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [navigate]);

  if (isApiMode && !tokenStore.hasSession()) {
    return <Navigate to="/login" replace />;
  }

  const logout = async () => {
    await logoutSession();
    navigate('/');
  };

  return (
    <div className="app">
      <div className="app__sky" aria-hidden="true" />

      <header className="app__bar">
        <div className="app__bar-inner">
          <Brand to="/feed" compact />

          <nav className="app__nav" aria-label="Основная навигация">
            {NAV.map((item) => (
              <Link
                key={item.key}
                to={item.to}
                className={item.key === active ? 'app__nav-link app__nav-link--active' : 'app__nav-link'}
                aria-current={item.key === active ? 'page' : undefined}
              >
                <Icon name={item.icon} size={17} />
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>

          <div className="app__bar-actions">
            <Link to="/me" className="app__me" aria-label="Мой профиль">
              <Avatar user={user} size={32} />
              <span className="app__me-name">{user.name.split(' ')[0]}</span>
            </Link>
            <button
              type="button"
              className="app__logout"
              onClick={() => void logout()}
              title="Выйти"
              aria-label="Выйти"
            >
              <Icon name="logout" size={17} />
            </button>
          </div>
        </div>
      </header>

      <main className="app__main">{children}</main>

      <nav className="app__tabs" aria-label="Навигация по разделам">
        {NAV.map((item) => (
          <Link
            key={item.key}
            to={item.to}
            className={item.key === active ? 'app__tab app__tab--active' : 'app__tab'}
            aria-current={item.key === active ? 'page' : undefined}
          >
            <Icon name={item.icon} size={20} />
            <span className="app__tab-label">{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
