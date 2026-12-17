# Контракт логики — spaceHack (веб + API)

Документ для разработчика логики. Веб-приложение живёт в `apps/web` и всегда
работает через настоящий FastAPI из `backend/` (`src/api/*` → `src/logic/*`).

- `src/logic/authStub.ts` и `src/logic/socialStub.ts` — тонкий мост к API:
  тестовых аккаунтов, мок-пользователей и локального демо-хранилища больше нет;
- адрес API задаётся `VITE_API_URL` (см. `apps/web/.env.example`);
- разметка и БЭМ-классы от слоя данных не зависят: страницы вызывают функции из
  `src/logic/*`, а те ходят в API.

Что уже подключено к настоящему API и что осталось доделать — ниже, по
разделам. Сверено с ветками репозитория `Gh0up/spaceHack` (`main` — FastAPI,
`dl` — Expo-клиент).

---

## 1. Карта экранов

### Вход и аккаунт

| Маршрут | Экран | Переходы |
| --- | --- | --- |
| `/` | Главная + «машина времени» | «Войти по почте» → `/login` |
| `/login` | Вход | успех → `/feed`; «Зарегистрироваться?» → `/register` с почтой; «Восстановить?» → `/recover` |
| `/register` | Регистрация | успех → `/verify`; «Войти» → `/login` |
| `/verify` | Подтверждение почты | 6-значный код из письма |
| `/confirm-email?token=` | Переход по ссылке из письма | успех → `/login` |
| `/recover` | Восстановление | почта → код → новый пароль → успех → `/login` |

### Модули ТЗ

| Маршрут | Экран | Переходы |
| --- | --- | --- |
| `/feed` | Лента: текст + одно фото, лайки, комментарии | автор → `/profile/:username`; «Карточки» → `/cards` |
| `/friends` | Друзья: список, заявки, поиск | человек → профиль |
| `/me` | Свой профиль: обложка, статистика, посты, друзья, редактирование, аватар | — |
| `/profile/:username` | Чужой профиль | добавить в друзья / принять заявку |
| `/cards` | Генератор карточек: шаблон, формат, текст, кадр, скачивание PNG | — |
| `/app` | Редирект на `/feed` (совместимость со старыми ссылками) | — |

Состояния, которые интерфейс уже показывает:

- ошибки отдельных полей (email, username, пароль, подтверждение);
- «почта не зарегистрирована» вместо строки «Забыли пароль?» (API не различает
  случаи, см. п. 4);
- «неверный пароль», «неверный код», «ссылка истекла»;
- таймер повторной отправки кода (60 с);
- загрузка кнопок и блокировка повторного сабмита;
- успех подтверждения почты, сброса пароля и сохранения профиля;
- лайк/анлайк с оптимистичным обновлением счётчика;
- добавление комментария (список обновляется сразу);
- публикация поста: только текст или текст + одно фото до 3 МБ, превью и
  удаление фото; отметка людей через `@username` (кнопка «Отметить» вставляет
  ник из списка друзей, в тексте он становится ссылкой на профиль);
- длинный текст в посте сворачивается до шести строк, кнопка «Читать дальше»
  раскрывает целиком;
- фото в посте показывается целиком (без обрезки), по клику открывается
  просмотр на весь экран с увеличением и закрытием по Esc;
- удаление своего поста с подтверждением в две кнопки;
- загрузка аватара в профиле (multipart);
- заявки в друзья: принять/скрыть, отправка заявки, поиск по имени/username;
- пустые состояния ленты, поиска и друзей;
- почта для `/verify` запоминается в `sessionStorage` (`spacehack.pendingEmail`);
- приложение закрыто без сессии: `/feed`, `/friends`, `/me`
  редиректят на `/login`.

---

## 2. Слой API (`src/api/`)

| Файл | Назначение |
| --- | --- |
| `config.ts` | `VITE_API_URL` / `VITE_API_PREFIX`, `resolveMediaUrl` |
| `tokens.ts` | `access`/`refresh`/кэш пользователя в `localStorage` |
| `client.ts` | `fetch` + Bearer, таймаут 15 с, один refresh при 401, `ApiError` |
| `types.ts` | DTO бэкенда (`TokenPair`, `UserOut`, `PostOut`, `FeedOut`, …) |
| `auth.ts` | register, login, me, confirm-email, logout, PATCH me, аватар |
| `social.ts` | `feed`, создание/удаление поста, публичный профиль |

Правила, которые уже соблюдены и их нельзя ломать:

- ошибки приводятся к `ApiError(status, message)` — страницы показывают
  `message` как есть, поэтому текст с бэкенда попадает в интерфейс;
- `401` → одна попытка `POST /auth/refresh`; не вышло — токены чистятся,
  `AppShell` уводит на `/login`;
- параллельные 401 ждут один и тот же `refreshPromise` (без шторма запросов);
- multipart для фото: `data-URL` → `Blob` (`dataUrlToBlob`), одно фото на пост;
- относительные `avatar_url` / `image_url` превращаются в абсолютные через
  `resolveMediaUrl`.

### Что подключено к API

| UI | Функция | Эндпоинт |
| --- | --- | --- |
| Вход | `loginWithEmail` | `POST /auth/login` + `GET /users/me` |
| Регистрация | `registerAccount` | `POST /auth/register` |
| Подтверждение | `confirmEmailToken` | `GET /auth/confirm-email?token=` |
| Ссылка из письма | `confirmEmailToken` | тот же эндпоинт, экран `/confirm-email?token=` |
| Выход | `logoutSession` | `POST /auth/logout` |
| Лента | `fetchFeed` | `GET /feed` |
| Публикация | `createPost` | `POST /posts` (multipart) |
| Удаление | `deletePost` | `DELETE /posts/{id}` |
| Лайки | `toggleLike` | `POST/DELETE /posts/{id}/like` |
| Комментарии | `fetchComments`, `addComment` | `GET/POST /posts/{id}/comments` |
| Свой профиль | `fetchProfile(me)` | `GET /users/{id}/profile` + `GET /users/me` |
| Чужой профиль | `fetchProfile(handle)` | `GET /users/{id}/profile` |
| Правка профиля | `updateProfile` | `PATCH /users/me` |
| Аватар | `uploadAvatar` | `POST /users/me/avatar` |
| Друзья, заявки, поиск | `fetchFriends`, `respondToRequest`, `sendRequest`, `searchPeople` | `GET/POST /friends`, `/friends/requests`, `/friends/search` |
| Карточки | `addSavedCard`, `listSavedCards`, `deleteSavedCard` | `localStorage`; серверные `/cards` не используются |
| Сброс пароля | `requestRecoveryCode`, `resetPassword` | `POST /auth/forgot-password`, `/auth/reset-password` |

### Вне MVP

| UI | Статус |
| --- | --- |
| Репосты | не реализованы |
| Блокировки | не реализованы |
| Приватность/2FA/обложка | не реализованы |
| 6-значный код подтверждения | подтверждение почты остаётся ссылкой |

---

## 3. API как есть

### Регистрация

```http
POST /api/v1/auth/register
{ "email": "…", "password": "…", "username": "…", "display_name": "Имя Фамилия" }

201 { "user": { … }, "message": "Registered. Confirmation email sent." }
409 — email или username заняты (одна ошибка на оба случая)
```

Важно: **токены не возвращаются**. Сначала подтверждение почты, но вход при
этом не блокируется: `/auth/login` работает и без подтверждения
(`email_confirmed=false` в `UserOut`).

### Вход и обновление

```http
POST /api/v1/auth/login
{ "email": "…", "password": "…" }
200 { "access_token": "…", "refresh_token": "…", "token_type": "bearer", "expires_in": 1800 }
401 "Invalid credentials" — и для неизвестной почты, и для неверного пароля

POST /api/v1/auth/refresh  { "refresh_token": "…" }  → TokenPair
POST /api/v1/auth/logout   { "refresh_token": "…" }  → { "message": "…" }
POST /api/v1/auth/logout-all (Bearer)                → { "message": "…" }
```

### Подтверждение почты

```http
GET  /api/v1/auth/confirm-email?token=<длинный токен>  → { "message": "…" }
POST /api/v1/auth/resend-confirmation (Bearer)         → { "message": "…" }
```

По ТЗ ждём **6-значный код**, поэтому `/verify` показывает OTP-поле;
подтверждение почты при этом остаётся по ссылке из письма. При `smtp_dry_run`
ссылка печатается в логах.

### Пользователи и лента

```http
GET   /api/v1/users/me (Bearer)  → UserOut
PATCH /api/v1/users/me (Bearer)  { display_name?, bio? } → UserOut
POST  /api/v1/users/me/avatar (Bearer, multipart file)   → UserOut
GET   /api/v1/users/{uuid}       → UserPublicOut

GET   /api/v1/feed?limit=20&offset=0 → { items: PostOut[], total, limit, offset }
POST  /api/v1/posts (Bearer, multipart: text?, file?) → PostOut (201)
GET   /api/v1/posts/{id}         → PostOut
DELETE /api/v1/posts/{id} (Bearer, только свой) → 204
```

`UserOut`: `id, email, username, display_name, bio, avatar_url, email_confirmed`.
`PostOut`: `id, author_id, text, image_url, created_at, author_username,
author_display_name, author_avatar_url` — автор «размазан» по полям, а не
вложенным объектом; клиент собирает `SocialUser` сам.

Состав остальных роутеров (`friends`, `comments`, `cards`) сверяйте с `backend/`:
клиент использует только те эндпоинты, что перечислены выше; серверные
`/cards` в веб-клиенте не задействованы.

---

## 4. Что нужно добавить в API

### Аккаунт

1. **Код подтверждения вместо ссылки**
   - `POST /auth/verify-email { email, code }` → `TokenPair` (или отдельный шаг
     перед входом);
   - `POST /auth/resend-code { email }` — **без Bearer**, иначе нельзя
     переотправить до входа;
   - срок жизни кода 10–15 минут, лимит попыток (например, 5), кулдаун 60 с.

2. **Различать «почта не зарегистрирована»**
   - сейчас оба случая дают 401 `Invalid credentials`;
   - интерфейс показывает кнопку «Зарегистрироваться?» только при неизвестной
     почте, поэтому сейчас вынужден писать «неверная почта или пароль»;
   - нужен машинно-читаемый код ошибки, например
     `401 { "detail": "email_not_registered" }` или `404` на отдельном
     предварительном эндпоинте;
   - риск email enumeration — решение по безопасности за вами.

3. **Восстановление пароля**
   - `POST /auth/password/forgot { email }` (всегда 202);
   - `POST /auth/password/verify-code { email, code }`;
   - `POST /auth/password/reset { email, code, new_password }`.

4. **Имя и фамилия**
   - в модели только `display_name`;
   - клиент склеивает «Имя Фамилия» и шлёт одним полем;
   - если нужны отдельные поля — добавить в модель и DTO, клиент готов.

5. **Профиль по username**
   - `GET /users/{uuid}` есть, `GET /users/{username}` — нет;
   - веб открывает чужой профиль из ленты и ищет автора по `author_username`
     в первых 100 постах: для «профиля по прямой ссылке» этого мало;
   - нужен `GET /users/by-username/{username}` или username в пути с
     различением UUID/логина.

6. **Сессия в вебе**
   - сейчас токены в `localStorage` с ротацией по 401;
   - для продакшена лучше `httpOnly` refresh-cookie + CSRF-защита;
   - помните про XSS-риск `localStorage` и срок жизни access-токена (30 мин).

7. **Ограничения пароля на сервере**
   - сейчас `Field(min_length=8, max_length=128)`;
   - по ТЗ 8–22 символа, буквы + цифры + спецсимвол;
   - проверяйте на бэкенде, иначе UI обходится.

8. **Расхождение форматов**
   - FastAPI отдаёт `access_token`, `refresh_token` (snake_case) — веб читает
     их напрямую;
   - Expo-клиент ждёт camelCase `accessToken` и читает токен из ответа
     `register`, который его не возвращает — привести DTO к одному виду.

### Модули соцсети

Предлагаемые контракты (имена можно поменять, важна форма данных):

```http
POST   /api/v1/posts/{id}/like             → { liked: true, likes_count }
DELETE /api/v1/posts/{id}/like             → { liked: false, likes_count }
GET    /api/v1/posts/{id}/comments         → { items: CommentOut[] }
POST   /api/v1/posts/{id}/comments { text }→ CommentOut

GET    /api/v1/users/search?q=             → { items: PersonOut[] }
GET    /api/v1/friends                     → { friends, incoming }
POST   /api/v1/friends/{user_id}/request
POST   /api/v1/friends/{user_id}/accept
POST   /api/v1/friends/{user_id}/decline
```

`PostOut` для ленты стоит дополнить: `likes_count, liked_by_me,
comments_count` — иначе счётчики останутся локальными и «слетят» при
перезагрузке.

Требования к фото:

- максимум одно на запись (ТЗ): валидация и в UI, и на сервере;
- лимит 3 МБ в UI, сжатие на клиенте до ~1600 px по длинной стороне;
- `accept="image/*"`, проверка MIME и реального содержимого на сервере.

Друзья: в UI есть заявки «входящие/исходящие», поиск и рекомендации.
Счётчик «общих друзей» убран из интерфейса: API не отдаёт это значение.

---

## 5. Правила пароля (UI уже реализует)

Файл: [`src/logic/passwordRules.ts`](../src/logic/passwordRules.ts).

- длина 8–22;
- есть буквы (латиница или кириллица);
- есть цифры;
- есть минимум один спецсимвол;
- «жёлтый» (допуск к регистрации) — все пункты выше;
- «зелёный» — 12+ символов, 2+ спецсимвола, заглавная буква и цифра;
- «красный» — не все пункты; ошибки показываются после ухода из поля (blur).

Логин: 3–50 символов, `[a-zA-Z0-9_]`.

---

## 6. Событие → обработчик → API

### Вход и аккаунт

| Элемент | Событие | Функция | API |
| --- | --- | --- | --- |
| «Войти» | submit | `loginWithEmail` | `POST /auth/login` |
| «Зарегистрироваться?» | click | — | переход с `state.email` |
| «Восстановить?» | click | — | `/recover` (честный отказ) |
| «Создать аккаунт» | submit | `registerAccount` | `POST /auth/register` |
| OTP / ссылка | ввод | `confirmEmailCode` / `confirmEmailToken` | `GET /auth/confirm-email` |
| «Сохранить пароль» | submit | `resetPassword` | честный отказ |

### Модули

| Элемент | Событие | Функция | API |
| --- | --- | --- | --- |
| Лента при открытии | mount | `fetchFeed` | `GET /feed` |
| «Опубликовать» | submit | `createPost` | `POST /posts` (multipart) |
| Удалить пост | click + подтверждение | `deletePost` | `DELETE /posts/{id}` |
| Сердце | click | `toggleLike` | `POST/DELETE /posts/{id}/like` |
| «Комментировать» | submit | `addComment` | `POST /posts/{id}/comments` |
| Удалить комментарий | click + подтверждение | `deleteComment` | `DELETE /comments/{id}` |
| Друзья при открытии | mount | `fetchFriends` | `GET /friends` + заявки |
| «Принять» / «Скрыть» | click | `respondToRequest` | `POST /friends/requests/{id}/respond` |
| «Добавить» | click | `sendRequest` | `POST /friends/requests` |
| «В друзьях» | click + подтверждение | `removeFriend` | `DELETE /friends/{id}` |
| Поиск людей | ввод, debounce 260 мс | `searchPeople` | — |
| Профиль при открытии | mount | `fetchProfile` | `GET /feed` + `GET /users/{uuid}` |
| «Сохранить» в профиле | submit | `updateProfile` | `PATCH /users/me` |
| Аватар | выбор файла | `uploadAvatar` | `POST /users/me/avatar` |
| «Скачать PNG» | click | `drawCard` | API не нужен |

Обработчики живут в страницах `src/pages/*.tsx`, вызовы — в `src/logic/*` и
`src/api/*`. Разметка и БЭМ-классы от логики не зависят.

---

## 7. Медиа и производительность

### Видео входа

- 6 наборов фонового видео под пропорции:
  `phone-tall 720×1680` (вытянутые телефоны, Sony 21:9), `phone 720×1560`,
  `phone-wide 900×1440`, `fold 1024×1280`, `tablet-landscape 1280×960`,
  `desktop 1600×900`;
- для каждого — `*-fwd.mp4` и `*-rev.mp4` (обратный рендер, потому что браузеры
  не поддерживают отрицательный `playbackRate`);
- выбор набора — по `width / height` вьюпорта (`src/config/introMedia.ts`),
  переключение при повороте экрана и ресайзе;
- позиция воспроизведения сохраняется при смене набора;
- `prefers-reduced-motion`, `saveData`, `hardwareConcurrency <= 2` или
  `deviceMemory <= 2` → постер вместо видео, включение по кнопке;
- в фоновой вкладке видео ставится на паузу (`visibilitychange`);
- генерация: `python3 scripts/generate_intro_video.py` (numpy, pillow, ffmpeg);

### «Машина времени»

`src/components/TimeMachine.tsx` + `time-machine.css`. Это не CSS-слайдшоу,
а canvas-сцена:

- `WarpField` — звёзды на `<canvas>`: позиция в полярных координатах, радиус
  растёт по фазе, скорость и яркость зависят от прогресса, к прибытии поле
  «взрывается» и гаснет; DPR ограничен двойкой, кадры только через `rAF`,
  при `prefers-reduced-motion` рисуется один статичный кадр;
- туманность и два плана звёзд — только `transform`/`opacity`, без `filter`
  и `blend-mode`;
- циферблат: два кольца, 60 рисок, бегущая стрелка, год `2026 → 1961`
  с «залипанием» на целевой дате, HUD с фазой перелёта и полосой прогресса;
- планета с луной и заголовок выезжают на прибытии;
- 4.6 с, скип кнопкой или `Esc`, повтор — из футера главной,
  принудительно `?intro=on`, отключение `?intro=off`;
- один раз за сессию: `sessionStorage['spacehack.timeMachineSeen']`.

### Бюджет производительности

- **нет `backdrop-filter`** (карточка входа, кнопки, панели) — «стекло»
  рисуется плотным градиентом и внутренней подсветкой;
- нет `mix-blend-mode` у зерна фона;
- у видео нет `will-change` и `transition` на `transform`; параллакс — через
  `requestAnimationFrame` и только на точном указателе;
- `.intro` изолирован `contain: layout paint style`;
- `will-change` только у трёх реально движущихся слоёв сцены;
- страницы приложения вообще не показывают видео: фон — статичные градиенты,
  верхняя панель без размытия.

---

## 8. Что не входит в этот этап

- реальная отправка писем и SMTP;
- чаты, видео и аудио, push-уведомления — запрещены ТЗ;
- тёмная/светлая темы — только тёмная космическая;
- модерация, жалобы, приватность профиля;
- серверная генерация карточек (всё в браузере);
- SSR: приложение — SPA, деплой статикой + прокси на API.

---

## 9. Как проверить

```bash
cd apps/web
npm install
npm run dev                                       # с бэкендом на :8000
VITE_API_URL=http://localhost:8000 npm run dev    # явный адрес API
```

Сценарии (нужен запущенный бэкенд и PostgreSQL):

1. Регистрация → письмо → вставить ссылку на `/verify` или ввести код → подтверждено.
2. Вход → лента с сервера; публикация с фото; удаление своего поста.
3. Лента: лайк, комментарии, публикация поста с фото, удаление своего поста.
4. Друзья: «Заявки» → «Принять»; «Поиск» → найти человека.
5. `/me`: правка имени и био, загрузка аватара — значения приходят из API.
6. Карточки: шаблон/формат, кадр, скачать PNG и сохранить в браузере.
7. `?intro=on` — повторить «машину времени», `?intro=off` — сразу контент.
8. Выход → `/feed` редиректит на `/login`.

Все данные живут в бэкенде; тестовых аккаунтов и мок-постов в клиенте нет.
