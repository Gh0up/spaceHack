import { Link, useNavigate } from 'react-router-dom';
import { Brand } from '../components/Brand';
import { Button } from '../components/Button';
import { replayTimeMachine } from '../components/time-machine-events';
import './landing.css';

const modules: { title: string; text: string }[] = [
  { title: 'Лента', text: 'текст и одно фото' },
  { title: 'Профили', text: 'био, обложка и посты' },
  { title: 'Друзья', text: 'заявки в обе стороны' },
  { title: 'Карточки', text: 'генератор изображений' },
];

export function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="stage landing">
      <header className="landing__bar">
        <Brand />
        <span className="badge" title="Сайт работает с живым FastAPI">
          <span className="badge__dot badge__dot--live" />
          API · FastAPI
        </span>
      </header>

      <main className="landing__main">
        <div className="landing__copy">
          <p className="eyebrow">Соцсеть · без чатов, видео и аудио</p>
          <h1 className="landing__title">
            space<span className="landing__title-accent">Hack</span>
          </h1>
          <p className="landing__lead">
            Лента публикаций, профили, друзья и генератор карточек. Войдите по почте —
            «машина времени» вернёт вас на орбиту.
          </p>

          <div className="landing__actions">
            <Button size="lg" icon="arrow-right" onClick={() => navigate('/login')}>
              Войти по почте
            </Button>
            <Button variant="ghost" size="lg" onClick={() => navigate('/register')}>
              Регистрация
            </Button>
          </div>

          <p className="landing__meta">6 модулей · MVP · прототип дизайна</p>
        </div>

        {/* Указатель разделов: номер, название, описание — без карточек с иконками. */}
        <div className="landing__index">
          <p className="landing__index-title">Содержание</p>
          <ol className="landing__index-list">
            {modules.map((module, index) => (
              <li className="landing__index-row" key={module.title}>
                <span className="landing__index-number">{String(index + 1).padStart(2, '0')}</span>
                <span className="landing__index-name">{module.title}</span>
                <span className="landing__index-text">{module.text}</span>
              </li>
            ))}
            <li className="landing__index-row landing__index-row--link">
              <span className="landing__index-number">05</span>
              <Link className="landing__index-name" to="/kit">
                Дизайн-кит
              </Link>
              <span className="landing__index-text">типографика и палитра</span>
            </li>
          </ol>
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