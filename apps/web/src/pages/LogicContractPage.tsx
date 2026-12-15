import { Link } from 'react-router-dom';
import { Brand } from '../components/Brand';
import { Button } from '../components/Button';
import { IntroBackdrop } from '../components/IntroBackdrop';
import './kit.css';
import './logic-contract.css';

const endpoints = [
  {
    method: 'POST',
    path: '/api/v1/auth/register',
    body: '{ email, password, username, display_name }',
    result: '201 · { user, message }',
    note: '409 — почта или логин заняты. Токенов не возвращает: сначала подтверждение почты.',
  },
  {
    method: 'POST',
    path: '/api/v1/auth/login',
    body: '{ email, password }',
    result: '{ access_token, refresh_token, token_type, expires_in }',
    note: '401 «Invalid credentials» и для неизвестной почты, и для неверного пароля.',
  },
  {
    method: 'GET',
    path: '/api/v1/auth/confirm-email?token=…',
    body: '—',
    result: '{ message }',
    note: 'Сейчас подтверждение по ссылке-токену (24 ч), а не 6-значным кодом.',
  },
  {
    method: 'POST',
    path: '/api/v1/auth/resend-confirmation',
    body: 'Bearer-токен',
    result: '{ message }',
    note: 'Требует авторизации. По ТЗ нужен повторный код до входа — нужен публичный эндпоинт.',
  },
  {
    method: 'GET',
    path: '/api/v1/users/me',
    body: 'Bearer-токен',
    result: 'UserOut',
    note: 'Профиль после входа.',
  },
];

const gaps = [
  {
    title: '6-значный код вместо ссылки',
    text: 'Бэкенд генерирует длинный токен и письмо-ссылку. По ТЗ нужен 6-значный код и экран /verify. Нужен контракт: код + срок жизни + лимит попыток.',
  },
  {
    title: '«Почта не зарегистрирована»',
    text: 'Сейчас login отдаёт одинаковый 401. Чтобы показать кнопку «Зарегистрироваться?», нужен отдельный код ошибки (email_not_registered). Это снижает приватность (email enumeration) — решение за логикой/безопасностью.',
  },
  {
    title: 'Восстановление пароля',
    text: 'Эндпоинтов сброса нет. Нужны POST /auth/password/forgot и POST /auth/password/reset (или verify-code + reset).',
  },
  {
    title: 'Имя и фамилия',
    text: 'В модели только display_name. Дизайн собирает «Имя» и «Фамилия (необязательно)»; логика может слать display_name = «Имя Фамилия» или добавить отдельные поля.',
  },
  {
    title: 'Хранение сессии в вебе',
    text: 'В Expo-приложении токен в SecureStore. Для веба нужен refresh-cookie или localStorage с refresh-ротацией. В дизайне сессия не реализована.',
  },
  {
    title: 'Защита от перебора',
    text: 'Код 123456 — только демо. Нужны лимиты попыток, срок жизни и повторная отправка с кулдауном (в UI уже 60 с).',
  },
];

export function LogicContractPage() {
  return (
    <>
      <IntroBackdrop controls={false} />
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
                ['/friends', 'Друзья', 'демо: заявки и поиск; API: баннер «нет модуля»'],
                ['/me', 'Профиль', 'обложка, посты, правка, аватар'],
                ['/cards', 'Карточки', 'шаблон, формат, PNG'],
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
              <li>Длина: 8–128 символов — ровно как <code>RegisterIn</code> в API.</li>
              <li>Буквы, цифры и спецсимволы — рекомендации для надёжности.</li>
              <li>Жёлтый/зелёный — индикатор сложности; регистрация разрешена при длине 8–128.</li>
              <li>Зелёный = 12+ символов, 2+ спецсимвола, заглавная буква и цифра.</li>
              <li>Красный = длина вне 8–128; ошибка показывается после blur.</li>
            </ul>
            <p className="kit__section-lead">
              Бэкенд проверяет <code>min_length=8</code> и <code>max_length=128</code>.
              Состав символов UI подсвечивает как рекомендации, но не блокирует запрос.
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
            <h2 className="kit__section-title" id="contract-replace">Как заменить заглушки</h2>
            <ol className="contract__steps">
              <li>Открыть <code>src/logic/authStub.ts</code> и заменить каждую функцию вызовом API.</li>
              <li>Подключить реальные ответы к экранам: <code>loginWithEmail</code>, <code>registerAccount</code>, <code>confirmEmailCode</code>.</li>
              <li>Убрать <code>DEMO_ACCOUNTS</code> и <code>DEMO_CODE</code>.</li>
              <li>Реализовать хранение сессии и refresh-ротацию.</li>
              <li>Оставить классы и разметку — они не зависят от логики.</li>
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
