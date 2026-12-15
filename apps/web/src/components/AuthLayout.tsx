import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Brand } from './Brand';
import { Icon, type IconName } from './Icon';
import './auth-layout.css';

interface AuthLayoutProps {
  children: ReactNode;
  /** Переопределяет текст левой колонки на широких экранах. */
  aside?: ReactNode;
}

interface AsideCopy {
  kicker: string;
  title: string;
  text: string;
  items?: { icon: IconName; label: string }[];
}

const asideByRoute: Record<string, AsideCopy> = {
  '/login': {
    kicker: 'машина времени уже прогрета',
    title: 'Вернитесь на орбиту.',
    text: 'Всё, что успели собрать до отключения связи: лента, друзья и карточки-воспоминания.',
    items: [
      { icon: 'feed', label: 'Лента из текста и одного фото' },
      { icon: 'users', label: 'Друзья и заявки' },
      { icon: 'sparkles', label: 'Карточки-воспоминания' },
    ],
  },
  '/register': {
    kicker: 'новый экипаж',
    title: 'До старта\u00A0— три шага.',
    text: 'Имя, логин, почта и пароль. Дальше — код из письма, и можно выходить на связь.',
    items: [
      { icon: 'user', label: 'Имя видно другим, фамилия — по желанию' },
      { icon: 'at', label: 'Уникальный логин через @' },
      { icon: 'mail', label: 'Подтверждение почты после регистрации' },
    ],
  },
  '/verify': {
    kicker: 'перед стартом',
    title: 'Почти на орбите.',
    text: 'Письмо уже в пути. Шесть цифр — и аккаунт подтверждён, а вы на орбите.',
    items: [
      { icon: 'mail', label: 'Код действует 15 минут' },
      { icon: 'shield', label: 'Вставить код можно целиком' },
    ],
  },
  '/recover': {
    kicker: 'сбой на орбите',
    title: 'Вернём связь.',
    text: 'Почта, код из письма, новый пароль. Лента, друзья и карточки останутся на месте.',
    items: [
      { icon: 'lock', label: 'Правила пароля те же, что при регистрации' },
      { icon: 'shield', label: 'Письма в демо не отправляются' },
    ],
  },
  '/app': {
    kicker: 'стыковка завершена',
    title: 'Вы на орбите.',
    text: 'Вход выполнен. Дальше начинается лента: текст и одно фото на карточку.',
    items: [
      { icon: 'feed', label: 'Лента и карточки-воспоминания' },
      { icon: 'users', label: 'Друзья и заявки' },
    ],
  },
};

const fallbackCopy = asideByRoute['/login'];

export function AuthLayout({ children, aside }: AuthLayoutProps) {
  const { pathname } = useLocation();
  const copy = asideByRoute[pathname] ?? fallbackCopy;

  return (
    <div className="stage auth">
      <header className="auth__bar">
        <Brand to="/" />
        <Link to="/kit" className="auth__bar-link">Дизайн-кит</Link>
      </header>

      <main className="auth__main">
        <div className="auth__layout">
          <aside className="auth__aside">
            {aside ?? (
              <>
                <p className="auth__aside-kicker">{copy.kicker}</p>
                <p className="auth__aside-title">{copy.title}</p>
                <p className="auth__aside-text">{copy.text}</p>
                {copy.items && (
                  <ul className="auth__aside-list">
                    {copy.items.map((item) => (
                      <li className="auth__aside-item" key={item.label}>
                        <span className="auth__aside-icon" aria-hidden="true">
                          <Icon name={item.icon} size={16} />
                        </span>
                        {item.label}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </aside>

          <div className="auth__panel">{children}</div>
        </div>
      </main>

      <footer className="stage__footer auth__footer">
        <span>© 2026 spaceHack · прототип</span>
        <span className="auth__footer-note">Дизайн и вёрстка · логика — на разработчике логики</span>
      </footer>
    </div>
  );
}
