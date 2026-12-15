import { Link, useNavigate } from 'react-router-dom';
import { API_CONFIGURED, isApiMode, setApiMode } from '../api/config';
import { Brand } from '../components/Brand';
import { Button } from '../components/Button';
import { Icon, type IconName } from '../components/Icon';
import { IntroBackdrop } from '../components/IntroBackdrop';
import { replayTimeMachine } from '../components/time-machine-events';
import './landing.css';

const modules: { icon: IconName; title: string; text: string }[] = [
  { icon: 'feed', title: 'Лента', text: 'Текст и одно фото' },
  { icon: 'users', title: 'Друзья', text: 'Заявки и контакты' },
  { icon: 'sparkles', title: 'Карточки', text: 'Воспоминания с орбиты' },
];

export function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="stage landing">
      <IntroBackdrop />

      <header className="landing__bar">
        <Brand />
        {API_CONFIGURED ? (
          <button
            type="button"
            className="badge badge--button"
            onClick={() => setApiMode(!isApiMode)}
            title="Переключить демо-режим и живой FastAPI"
          >
            <span className={isApiMode ? 'badge__dot badge__dot--live' : 'badge__dot'} />
            {isApiMode ? 'API · FastAPI' : 'демо · MVP'}
          </button>
        ) : (
          <span className="badge">
            <span className="badge__dot" />
            демо · MVP
          </span>
        )}
      </header>

      <main className="landing__main">
        <div className="landing__copy">
          <p className="landing__eyebrow">Соцсеть на орбите</p>
          <h1 className="landing__title">
            <span className="landing__title-text">
              space<span className="landing__title-accent">Hack</span>
            </span>
          </h1>
          <p className="landing__lead">
            Лента, друзья и карточки-воспоминания. Войдите по почте — и «машина времени» вернёт
            вас на орбиту.
          </p>

          <div className="landing__actions">
            <Button size="lg" icon="arrow-right" onClick={() => navigate('/login')}>
              Войти по почте
            </Button>
            <Button variant="ghost" size="lg" onClick={() => navigate('/kit')}>
              Дизайн-кит
            </Button>
          </div>

          <p className="landing__meta">6 модулей · без чатов, видео и аудио · прототип</p>
        </div>

        <div className="landing__showcase" aria-hidden="true">
          {modules.map((module, index) => (
            <div className={`landing__tile landing__tile--${index + 1}`} key={module.title}>
              <span className="landing__tile-icon">
                <Icon name={module.icon} size={20} />
              </span>
              <p className="landing__tile-title">{module.title}</p>
              <p className="landing__tile-text">{module.text}</p>
              <span className="landing__tile-index">0{index + 1}</span>
            </div>
          ))}
          <span className="landing__orbit" />
        </div>
      </main>

      <footer className="stage__footer landing__footer">
        <span>© 2026 spaceHack · прототип дизайна</span>
        <div className="landing__footer-actions">
          <button type="button" className="landing__replay" onClick={replayTimeMachine}>
            Повторить анимацию входа
          </button>
          <Link className="link" to="/kit">Дизайн-кит</Link>
        </div>
      </footer>
    </div>
  );
}
