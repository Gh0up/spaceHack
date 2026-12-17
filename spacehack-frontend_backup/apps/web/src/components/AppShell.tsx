import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { tokenStore } from '../api/tokens';
import type { IconName } from './Icon';
import { Icon } from './Icon';
import { Brand } from './Brand';
import { Avatar } from './Avatar';
import {
  fetchIncomingRequestCount,
  getCurrentUser,
  refreshCurrentUser,
} from '../logic/socialStub';
import './app-shell.css';

interface NavItem {
  key: 'feed' | 'friends' | 'cards' | 'settings';
  to: string;
  label: string;
  icon: IconName;
}

const NAV: NavItem[] = [
  { key: 'feed', to: '/feed', label: 'Лента', icon: 'feed' },
  { key: 'friends', to: '/friends', label: 'Друзья', icon: 'users' },
  { key: 'cards', to: '/cards', label: 'Карточки', icon: 'cards' },
  { key: 'settings', to: '/settings', label: 'Настройки', icon: 'settings' },
];

function activeKey(pathname: string): NavItem['key'] | null {
  if (pathname.startsWith('/friends')) return 'friends';
  if (pathname.startsWith('/cards')) return 'cards';
  if (pathname.startsWith('/settings')) return 'settings';
  if (pathname.startsWith('/me') || pathname.startsWith('/profile')) return null;
  return 'feed';
}

function pageLabel(key: NavItem['key'] | null, pathname: string): string {
  if (key) return NAV.find((item) => item.key === key)?.label ?? '';
  if (pathname.startsWith('/me') || pathname.startsWith('/profile')) return 'Профиль';
  return '';
}

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const active = activeKey(pathname);
  const activeIndex = active ? Math.max(0, NAV.findIndex((item) => item.key === active)) : 0;
  const crumbLabel = pageLabel(active, pathname);
  const [user, setUser] = useState(getCurrentUser);
  const [incoming, setIncoming] = useState(0);

  useEffect(() => {
    if (!tokenStore.hasSession()) return;
    let alive = true;
    void refreshCurrentUser().then((next) => {
      if (!alive) return;
      setUser(next ?? getCurrentUser());
    });
    void fetchIncomingRequestCount().then((count) => {
      if (alive) setIncoming(count);
    });
    return () => {
      alive = false;
    };
  }, [pathname]);

  useEffect(() => {
    const reload = () => {
      if (!tokenStore.hasSession()) {
        setIncoming(0);
        return;
      }
      void fetchIncomingRequestCount().then(setIncoming);
    };
    window.addEventListener('spacehack:friends-changed', reload);
    const timer = window.setInterval(reload, 30000);
    return () => {
      window.removeEventListener('spacehack:friends-changed', reload);
      window.clearInterval(timer);
    };
  }, []);

  if (!tokenStore.hasSession()) {
    return <Navigate to="/login" replace />;
  }

  const navStyle = {
    '--nav-index': activeIndex,
    '--nav-count': NAV.length,
    '--tab-count': NAV.length,
  } as CSSProperties;

  return (
    <div className="app" style={navStyle}>
      <aside className="app__rail">
        <div className="app__rail-head">
          <Brand to="/feed" />
        </div>

        <nav className="app__nav" aria-label="Навигация по разделам">
          <span
            className={active ? 'app__nav-marker' : 'app__nav-marker app__nav-marker--hidden'}
            aria-hidden="true"
          />
          {NAV.map((item, index) => (
            <Link
              key={item.key}
              to={item.to}
              className={item.key === active ? 'app__nav-item app__nav-item--active' : 'app__nav-item'}
              aria-current={item.key === active ? 'page' : undefined}
            >
              <span className="app__nav-index">{String(index + 1).padStart(2, '0')}</span>
              <span className="app__nav-label">
                {item.label}
                {item.key === 'friends' && incoming > 0 && (
                  <span
                    className="app__nav-badge"
                    title={`${incoming} входящих заявок`}
                  >
                    {incoming > 99 ? '99+' : incoming}
                  </span>
                )}
              </span>
              <span className="app__nav-icon" aria-hidden="true">
                <Icon name={item.icon} size={17} />
              </span>
            </Link>
          ))}
        </nav>

        <div className="app__rail-foot">
          <p className="app__rail-note">
            <span>spaceHack</span>
            <span>соцсеть</span>
          </p>
        </div>
      </aside>

      <div className="app__column">
        <header className="app__top">
          <div className="app__top-inner">
            <span className="app__top-brand">
              <Brand to="/feed" compact />
            </span>

            <span className="app__crumb">
              {active && (
                <span className="app__crumb-index">{String(activeIndex + 1).padStart(2, '0')}</span>
              )}
              {crumbLabel}
            </span>

            <div className="app__account">
              <Link to="/me" className="app__me" aria-label="Мой профиль">
                <Avatar user={user} size={28} />
                <span className="app__me-meta">
                  <span className="app__me-name">{user.name.split(' ')[0]}</span>
                  <span className="app__me-user">@{user.username}</span>
                </span>
              </Link>
            </div>
          </div>
        </header>

        <main className="app__main">{children}</main>
      </div>

      <nav className="app__tabs" aria-label="Навигация по разделам">
        <span
          className={active ? 'app__tab-marker' : 'app__tab-marker app__tab-marker--hidden'}
          aria-hidden="true"
        />
        {NAV.map((item) => (
          <Link
            key={item.key}
            to={item.to}
            className={item.key === active ? 'app__tab app__tab--active' : 'app__tab'}
            aria-current={item.key === active ? 'page' : undefined}
          >
            <span className="app__tab-icon">
              <Icon name={item.icon} size={20} />
              {item.key === 'friends' && incoming > 0 && (
                <span className="app__tab-badge">{incoming > 99 ? '99+' : incoming}</span>
              )}
            </span>
            <span className="app__tab-label">{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
