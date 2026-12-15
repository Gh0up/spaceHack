import { Link } from 'react-router-dom';
import { Brand } from '../components/Brand';
import { Button } from '../components/Button';
import './kit.css';
import './logic-contract.css';

const endpoints = [
  { method: 'POST', path: '/api/v1/auth/register', body: '{ email, password, username, display_name? }', result: '201 · { user, message }', note: '409 — почта или логин заняты. Токенов не возвращает, клиент сразу логинится.' },
  { method: 'POST', path: '/api/v1/auth/login', body: '{ email, password }', result: '{ access_token, refresh_token, token_type, expires_in }', note: '401 «Invalid credentials» и для неизвестной почты, и для неверного пароля.' },
  { method: 'POST', path: '/api/v1/auth/refresh', body: '{ refresh_token }', result: 'новая пара токенов', note: 'Старый refresh отзывается (ротация).' },
  { method: 'POST', path: '/api/v1/auth/logout | logout-all', body: '{ refresh_token } / Bearer', result: '{ message }', note: 'Выход с устройства или со всех сессий.' },
  { method: 'GET', path: '/api/v1/auth/confirm-email?token=…', body: '—', result: '{ message }', note: 'Подтверждение по ссылке из письма.' },
  { method: 'POST', path: '/api/v1/auth/forgot-password', body: '{ email }', result: '{ message }', note: 'Шлёт 6-значный код на почту (ответ не раскрывает наличие аккаунта).' },
  { method: 'POST', path: '/api/v1/auth/reset-password', body: '{ email, code, new_password }', result: '{ message }', note: 'Код действует 15 минут; старые сессии отзываются.' },
  { method: 'POST', path: '/api/v1/auth/change-password', body: '{ current_password, new_password }', result: '{ message }', note: 'Требует Bearer.' },
  { method: 'GET/PATCH', path: '/api/v1/users/me', body: 'Bearer / { display_name, bio }', result: 'UserOut', note: 'Свой профиль и его правка.' },
  { method: 'POST', path: '/api/v1/users/me/avatar', body: 'multipart: file', result: 'UserOut', note: 'JPEG/PNG/WebP до 5 МБ.' },
  { method: 'GET', path: '/api/v1/users/{id}/profile', body: 'Bearer (необязательно)', result: '{ person, relation, mutual_friends, stats, posts, friends }', note: 'Профиль с постами, друзьями и статистикой.' },
  { method: 'GET', path: '/api/v1/feed', body: 'Bearer (необязательно)', result: '{ items, total, limit, offset }', note: 'В постах likes_count, comments_count, liked_by_me.' },
  { method: 'POST', path: '/api/v1/posts', body: 'multipart: text, file?', result: '201 · PostOut', note: 'Текст + максимум одно фото.' },
  { method: 'GET/DELETE', path: '/api/v1/posts/{id}', body: 'Bearer для DELETE', result: 'PostOut / 204', note: 'Удалять может только автор.' },
  { method: 'POST/DELETE', path: '/api/v1/posts/{id}/like', body: 'Bearer', result: '{ liked, likes_count }', note: 'Идемпотентно.' },
  { method: 'GET/POST', path: '/api/v1/posts/{id}/comments', body: 'Bearer / { text }', result: 'CommentListOut / CommentOut', note: 'Удаление — автор комментария или автор поста.' },
  { method: 'GET/POST', path: '/api/v1/friends | /friends/requests', body: 'Bearer', result: 'списки друзей и заявок', note: 'accept/decline/cancel/respond + поиск /friends/search.' },
  { method: 'GET/POST', path: '/api/v1/cards | /cards/{id}', body: '{ title, subtitle?, template }', result: 'CardOut с image_url', note: 'JPEG 1080×1350 генерируется на сервере.' },
];

const gaps = [
  {
    title: '6-значный код подтверждения',
    text: 'Подтверждение почты остаётся по ссылке. Сброс пароля уже использует 6-значный код; для подтверждения регистрации можно добавить такой же поток, если понадобится.',
  },
  {
    title: '«Почта не зарегистрирована»',
    text: 'Login отдаёт одинаковый 401 для неизвестной почты и неверного пароля — это защита от email enumeration.',
  },
  {
    title: 'Приватность и 2FA',
    text: 'Закрытый профиль, двухфакторная защита и оформление обложки остаются демо-настройками браузера: API хранит профиль, друзей, лайки и карточки.',
  },
  {
    title: 'Репосты и блокировки',
    text: 'Эти действия скрыты в API-режиме: в бэкенде есть лента, друзья, лайки, комментарии и карточки, но нет репостов и чёрного списка.',
  },
];

export function LogicContractPage() {
  return (
    <>
      <div className="stage kit">
        <header className="kit__bar">
          <Brand to="/" />
          <div className="kit__bar-actions">
            <Link className="link" to="/kit">Дизайн-кит</Link>
            <Link className="link" to="/login">К входу</Link>
          </div>
        </header>

        <main className="kit__main">
          <header className="kit__head">
            <p className="kit__eyebrow">передача · дизайн → логика</p>
            <h1 className="kit__title">Контракт логики</h1>
            <p className="kit__lead">
              Веб-клиент работает в двух режимах: демо на заглушках и живой API
              FastAPI. Ниже — что уже подключено, какие состояния поддержаны и что
              осталось доделать в бэкенде.
            </p>
            <div className="kit__head-actions">
              <Button size="sm" variant="ghost" icon="arrow-left" iconSide="left" onClick={() => window.history.back()}>
                Назад
              </Button>
              <code className="contract__path">apps/web/src/api + src/logic</code>
            </div>
          </header>

          <section className="kit__section" aria-labelledby="contract-ready">
            <h2 className="kit__section-title" id="contract-ready">Что готово</h2>
            <ul className="contract__checklist">
              <li>Все экраны входа: главная, вход, регистрация, подтверждение, восстановление, успех.</li>
              <li>Состояния: ошибки полей, «почта не зарегистрирована», неверный пароль, неверный код, таймер повторной отправки.</li>
              <li>Валидация пароля по ТЗ и шкала «плохой / средний / хороший».</li>
              <li>6-значный код в демо и ссылка из письма в API: посимвольный ввод, вставка, Backspace, стрелки.</li>
              <li>Лента, публикация с одним фото, удаление своей записи, профиль с аватаром, карточки.</li>
              <li>Живой API: токены, refresh по 401, multipart для фото, демо-фолбэк.</li>
              <li>Видео под 6 пропорций + обратные версии; «машина времени» — canvas-варп.</li>
              <li>БЭМ-классы, адаптив, фокус, reduced-motion.</li>
            </ul>
          </section>

          <section className="kit__section" aria-labelledby="contract-screens">
            <h2 className="kit__section-title" id="contract-screens">Маршруты и состояния</h2>
            <div className="contract__table" role="table" aria-label="Маршруты">
              <div className="contract__row contract__row--head" role="row">
                <span role="columnheader">Маршрут</span>
                <span role="columnheader">Экран</span>
                <span role="columnheader">Состояния</span>
              </div>
              {[
                ['/', 'Главная + «машина времени»', 'онбординг-анимация, пропуск, повтор'],
                ['/login', 'Вход', 'обычный, ошибка, почта не найдена'],
                ['/register', 'Регистрация', 'имя, логин, почта, пароль + шкала, подтверждение'],
                ['/verify', 'Подтверждение', 'демо — код, API — ссылка из письма, успех'],
                ['/confirm-email', 'Переход по ссылке', 'проверка, успех, истёкшая ссылка'],
                ['/recover', 'Восстановление', 'почта → код → новый пароль → успех'],
                ['/feed', 'Лента', 'лента, публикация, фото, удаление'],
                ['/friends', 'Друзья', 'API: список, поиск, заявки'],
                ['/me', 'Профиль', 'посты, друзья, статистика, правка, аватар'],
                ['/cards', 'Карточки', 'API: генерация JPEG, список, удаление'],
                ['/kit', 'Дизайн-кит', 'токены и компоненты'],
              ].map(([route, screen, states]) => (
                <div className="contract__row" role="row" key={route}>
                  <code role="cell">{route}</code>
                  <span role="cell">{screen}</span>
                  <span role="cell">{states}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="kit__section" aria-labelledby="contract-api">
            <h2 className="kit__section-title" id="contract-api">API: как есть</h2>
            <p className="kit__section-lead">
              Сверено с ветками <code>main</code> (FastAPI) и <code>dl</code> (Expo-клиент).
            </p>
            <div className="contract__api">
              {endpoints.map((endpoint) => (
                <article className="contract__endpoint" key={endpoint.path}>
                  <div className="contract__endpoint-head">
                    <span className="contract__method">{endpoint.method}</span>
                    <code>{endpoint.path}</code>
                  </div>
                  <p className="contract__endpoint-line"><span>Тело:</span> {endpoint.body}</p>
                  <p className="contract__endpoint-line"><span>Ответ:</span> {endpoint.result}</p>
                  <p className="contract__endpoint-note">{endpoint.note}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="kit__section" aria-labelledby="contract-gaps">
            <h2 className="kit__section-title" id="contract-gaps">Что расходится с ТЗ</h2>
            <div className="contract__gaps">
              {gaps.map((gap) => (
                <article className="contract__gap" key={gap.title}>
                  <h3>{gap.title}</h3>
                  <p>{gap.text}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="kit__section" aria-labelledby="contract-password">
            <h2 className="kit__section-title" id="contract-password">Правила пароля</h2>
            <ul className="contract__rules">
              <li>Длина: 8–128 символов — как <code>RegisterIn</code> в API.</li>
              <li>Буквы, цифры и спецсимволы — рекомендации для индикатора сложности.</li>
              <li>Жёлтый/зелёный — индикатор; регистрация разрешена при длине 8–128.</li>
              <li>Зелёный = 12+ символов, 2+ спецсимвола, заглавная буква и цифра.</li>
              <li>Красный = длина вне 8–128; ошибка показывается после blur.</li>
            </ul>
            <p className="kit__section-lead">
              Бэкенд проверяет <code>min_length=8</code> и <code>max_length=128</code>.
              Состав символов UI подсвечивает как рекомендации.
            </p>
          </section>

          <section className="kit__section" aria-labelledby="contract-assets">
            <h2 className="kit__section-title" id="contract-assets">Медиа и производительность</h2>
            <ul className="contract__rules">
              <li>Видео: 6 наборов (720×1680, 720×1560, 900×1440, 1024×1280, 1280×960, 1600×900) + reverse.</li>
              <li>Выбор — по пропорции вьюпорта, переключение при повороте экрана.</li>
              <li>Обратное воспроизведение — отдельный файл, пинг-понг без стыка.</li>
              <li>Save-Data и prefers-reduced-motion: показываем постер, видео по кнопке.</li>
              <li>Генерация: <code>python3 scripts/generate_intro_video.py</code>.</li>
            </ul>
          </section>

          <section className="kit__section" aria-labelledby="contract-replace">
            <h2 className="kit__section-title" id="contract-replace">Что уже подключено</h2>
            <ol className="contract__steps">
              <li>Регистрация, вход, refresh-ротация и выход — через FastAPI.</li>
              <li>Лента, посты с фото, удаление, лайки и комментарии.</li>
              <li>Друзья: поиск, заявки, принятие/отклонение и удаление.</li>
              <li>Профиль: имя, био, аватар, посты, друзья и статистика.</li>
              <li>Карточки: серверная генерация JPEG, список и удаление.</li>
              <li>Восстановление пароля по 6-значному коду из письма.</li>
            </ol>
            <div className="kit__head-actions">
              <Link className="kit__doc-link" to="/kit">Компоненты и токены →</Link>
            </div>
          </section>
        </main>

        <footer className="stage__footer kit__footer">
          <span>© 2026 spaceHack · дизайн-прототип</span>
          <Link className="link" to="/">На главную</Link>
        </footer>
      </div>
    </>
  );
}
