import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { isApiMode } from '../api/config';
import { tokenStore } from '../api/tokens';
import type { IconName } from './Icon';
import { Icon } from './Icon';
import { Brand } from './Brand';
import { Avatar } from './Avatar';
import { getCurrentUser, refreshCurrentUser } from '../logic/socialStub';
import { logoutSession } from '../logic/authStub';
import './app-shell.css';

/**
 * Каркас авторизованной части.
 *
 * Десктоп: вертикальный рельс навигации слева — рельс, линейка, колонка
 * контента. Телефон: та же навигация в нижней панели. Активная вкладка
 * переключается плавно: индикатор едет по рельсу или по нижней панели.
 * Кнопки профиля и выхода стоят в строке аккаунта и выровнены по правому
 * краю колонки контента, а не по краю экрана.
 */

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
  const navigate = useNavigate();
  const active = activeKey(pathname);
  const activeIndex = active ? Math.max(0, NAV.findIndex((item) => item.key === active)) : 0;
  const crumbLabel = pageLabel(active, pathname);
  const [user, setUser] = useState(getCurrentUser);

  // Кэш пользователя мог потеряться (новый браузер, истёкший токен):
  // подтягиваем /users/me, чтобы строка аккаунта была настоящей.
  useEffect(() => {
    if (!isApiMode || !tokenStore.hasSession()) return;
    let alive = true;
    void refreshCurrentUser().then((next) => {
      if (!alive) return;
      setUser(next ?? getCurrentUser());
    });
    return () => {
      alive = false;
    };
  }, [pathname]);

  if (isApiMode && !tokenStore.hasSession()) {
    return <Navigate to="/login" replace />;
  }

  const logout = async () => {
    await logoutSession();
    navigate('/');
  };

  // Номер активной вкладки — для плавного индикатора (рельс и нижняя панель).
  const navStyle = {
    '--nav-index': activeIndex,
    '--nav-count': NAV.length,
    '--tab-count': NAV.length + 1,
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
              <span className="app__nav-label">{item.label}</span>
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
          <button
            type="button"
            className="app__logout app__logout--rail"
            onClick={() => void logout()}
            title="Выйти из аккаунта"
            aria-label="Выйти из аккаунта"
          >
            <Icon name="logout" size={16} />
            <span className="app__logout-label">Выйти</span>
          </button>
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
            <Icon name={item.icon} size={20} />
            <span className="app__tab-label">{item.label}</span>
          </Link>
        ))}
        <button
          type="button"
          className="app__tab app__tab--logout"
          onClick={() => void logout()}
          aria-label="Выйти из аккаунта"
          title="Выйти из аккаунта"
        >
          <Icon name="logout" size={20} />
          <span className="app__tab-label">Выйти</span>
        </button>

      </nav>
    </div>
  );
}