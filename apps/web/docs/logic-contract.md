# Контракт логики — spaceHack (дизайн-прототип)

Документ для разработчика логики. Дизайн-прототип **не содержит бизнес-логики**:
все ответы API подменены заглушками в [`src/logic/authStub.ts`](../src/logic/authStub.ts)
и [`src/logic/socialStub.ts`](../src/logic/socialStub.ts).
Задача — заменить заглушки реальными вызовами, не меняя разметку и БЭМ-классы.

Сверено с ветками репозитория `Gh0up/spaceHack`:

- `main` — FastAPI-бэкенд (`backend/app/routers/auth.py`, `schemas/auth.py`);
- `dl` — Expo-клиент (`public/src/api/endpoints.ts`, `stores/useAuthStore.ts`).

---

## 1. Карта экранов

### Вход и аккаунт

| Маршрут | Экран | Переходы |
| --- | --- | --- |
| `/` | Главная + «машина времени» | «Войти по почте» → `/login`; дизайн-кит |
| `/login` | Вход | успех → `/feed`; «Зарегистрироваться?» → `/register` с почтой; «Восстановить?» → `/recover` |
| `/register` | Регистрация | успех → `/verify`; «Войти» → `/login` |
| `/verify` | Код из письма | успех → вход с почтой; «Изменить почту» → `/register` |
| `/recover` | Восстановление | почта → код → новый пароль → успех → `/login` |

### Модули ТЗ

| Маршрут | Экран | Переходы |
| --- | --- | --- |
| `/feed` | Лента: текст + одно фото, лайки, комментарии | автор → `/profile/:username`; «Карточки» → `/cards` |
| `/friends` | Друзья: список, заявки, поиск | человек → профиль |
| `/me` | Свой профиль: обложка, статистика, посты, друзья, редактирование | — |
| `/profile/:username` | Чужой профиль | добавить в друзья / принять заявку |
| `/cards` | Генератор карточек: шаблон, формат, текст, кадр, скачивание PNG | — |
| `/app` | Редирект на `/feed` (совместимость со старыми ссылками) | — |

Состояния, которые дизайн уже умеет показывать:

- ошибки отдельных полей (email, username, пароль, подтверждение);
- «почта не зарегистрирована» вместо строки «Забыли пароль?»;
- «неверный пароль» и «неверный код»;
- таймер повторной отправки кода (60 с);
- загрузка кнопок;
- успех подтверждения почты, сброса пароля и сохранения профиля;
- лайк/анлайк с оптимистичным обновлением счётчика;
- добавление комментария (список обновляется сразу);
- публикация поста: текст, одно фото до 3 МБ, превью и удаление фото;
- заявки в друзья: принять/скрыть, отправка заявки, поиск по имени/username;
- пустые состояния ленты, поиска и друзей;
- почта для `/verify` запоминается в `sessionStorage` (`spacehack.pendingEmail`),
  поэтому обновление страницы с кодом не выбрасывает на регистрацию.

---

## 2. Заглушки, которые нужно заменить

### Аккаунт — `src/logic/authStub.ts`

| Функция | Эффект в UI |
| --- | --- |
| `loginWithEmail(email, password)` | вход; ветки `ok`, `email_not_registered`, `invalid_password` |
| `registerAccount(payload)` | регистрация; `email_taken`, `username_taken` |
| `confirmEmailCode(code)` | подтверждение почты |
| `confirmRecoveryCode(code)` | код при восстановлении |
| `requestRecoveryCode(email)` | отправка кода на почту |
| `resetPassword(email, code, newPassword)` | сохранение нового пароля |
| `resendEmailCode(email)` | повторная отправка кода |

### Модули — `src/logic/socialStub.ts`

| Функция | Что возвращает / меняет |
| --- | --- |
| `fetchFeed()` | посты (свежие сверху) + авторы одним словарём |
| `createPost({ text, image })` | новая запись; `image` — data-URL одного фото |
| `toggleLike(postId)` | `{ likes, liked }` после переключения |
| `addComment(postId, text)` | новый комментарий |
| `fetchFriends()` | `{ friends, incoming, suggested }` |
| `respondToRequest(userId, accept)` | принять/скрыть заявку |
| `sendRequest(userId)` | отправить заявку |
| `searchPeople(query)` | поиск по имени, username и bio |
| `fetchProfile(username)` | профиль + статистика + посты + друзья |
| `updateProfile({ name, bio, location })` | сохранение своего профиля |

Генератор карточек работает **полностью на клиенте** (`src/logic/cardImage.ts`,
canvas → PNG) и в API не нуждается.

Демо-данные (удалить при интеграции):

- `demo@spacehack.app` / `Space#2026`
- `duchkoff@spacehack.app` / `Space#2026`
- код подтверждения — `123456`
- текущий пользователь соцчасти — `duchkoff` (Захар Дучкофф)

Заглушка запоминает зарегистрированные аккаунты, посты, лайки и заявки в памяти
вкладки — сценарии проходятся целиком. После перезагрузки страницы память
очищается: это ожидаемо для демо. Для проверки API это даже удобно — состояние
всегда одинаковое.

---

## 3. API как есть

### Регистрация

```http
POST /api/v1/auth/register
{ "email": "…", "password": "…", "username": "…", "display_name": "Имя Фамилия" }

201 { "user": { … }, "message": "Registered. Confirmation email sent." }
409 — email или username заняты
```

Важно: **токены не возвращаются**. Сначала подтверждение почты.

### Вход

```http
POST /api/v1/auth/login
{ "email": "…", "password": "…" }

200 {
  "access_token": "…",
  "refresh_token": "…",
  "token_type": "bearer",
  "expires_in": 1800
}
401 "Invalid credentials" — и для неизвестной почты, и для неверного пароля
```

### Подтверждение почты (сейчас)

```http
GET /api/v1/auth/confirm-email?token=<длинный токен>   → { "message": "…" }
POST /api/v1/auth/resend-confirmation (Bearer)         → { "message": "…" }
```

Дизайн по ТЗ ждёт **6-значный код** и экран `/verify`, а не ссылку.

### Профиль и пользователи

```http
GET /api/v1/users/me (Bearer) → UserOut
```

`UserOut`: `id, email, username, display_name, bio, avatar_url, email_confirmed`.

Постов, лайков, комментариев, друзей и поиска людей в текущем бэкенде **нет** —
эти модули нужно спроектировать (см. следующий раздел).

---

## 4. Что нужно добавить в API

### Аккаунт

1. **Код подтверждения вместо ссылки**
   - `POST /auth/verify-email { email, code }` → `{ access_token, refresh_token, … }`
     или отдельный шаг перед входом;
   - `POST /auth/resend-code { email }` — **без Bearer**, иначе нельзя переотправить до входа;
   - срок жизни кода 10–15 минут, лимит попыток (например, 5), кулдаун отправки 60 с.

2. **Различать «почта не зарегистрирована»**
   - сейчас оба случая дают 401 `Invalid credentials`;
   - дизайн показывает кнопку «Зарегистрироваться?» только при неизвестной почте;
   - нужен машинно-читаемый код ошибки, например `401 { "detail": "email_not_registered" }`
     или `404` на отдельном предварительном эндпоинте;
   - учитывайте риск email enumeration — решение по безопасности за вами.

3. **Восстановление пароля**
   - `POST /auth/password/forgot { email }` (всегда 202, чтобы не раскрывать наличие почты);
   - `POST /auth/password/verify-code { email, code }`;
   - `POST /auth/password/reset { email, code, new_password }`.

4. **Имя и фамилия**
   - в модели только `display_name`;
   - дизайн собирает «Имя» и «Фамилия (необязательно)»;
   - либо слать `display_name = "Имя Фамилия".trim()`, либо добавить поля.

5. **Сессия в вебе**
   - Expo-клиент хранит токен в `SecureStore`;
   - для веба нужен `httpOnly` refresh-cookie либо аккуратная ротация в `localStorage`;
   - в дизайне сессия не реализована: `/feed` открывается без проверки токена.

6. **Расхождение форматов**
   - FastAPI отдаёт `access_token`, `refresh_token` (snake_case);
   - `dl`: `AuthResponse { accessToken }` (camelCase) и `useAuthStore` читает
     `res.accessToken` сразу после `register`, хотя `register` его не возвращает;
   - нужно привести DTO к одному виду и поправить клиент.

7. **Ограничения пароля на сервере**
   - сейчас `Field(min_length=8, max_length=128)`;
   - по ТЗ: 8–22 символа, буквы + цифры + спецсимвол;
   - проверьте на бэкенде, иначе UI обходится.

### Модули соцсети

Предлагаемые контракты (имена можно поменять, важна форма данных):

```http
GET    /api/v1/feed?cursor=&limit=20       → { items: PostOut[], next_cursor }
POST   /api/v1/posts { text, image_url? }  → PostOut
DELETE /api/v1/posts/{id}
POST   /api/v1/posts/{id}/like             → { liked: true, likes_count }
DELETE /api/v1/posts/{id}/like             → { liked: false, likes_count }
GET    /api/v1/posts/{id}/comments         → { items: CommentOut[] }
POST   /api/v1/posts/{id}/comments { text }→ CommentOut

GET    /api/v1/users/{username}            → { user, stats, relation }
PATCH  /api/v1/users/me { display_name?, bio?, location? }
GET    /api/v1/users/search?q=             → { items: PersonOut[] }

GET    /api/v1/friends                     → { friends, incoming }
POST   /api/v1/friends/{user_id}/request
POST   /api/v1/friends/{user_id}/accept
POST   /api/v1/friends/{user_id}/decline

POST   /api/v1/uploads (multipart/form-data) → { url }
```

`PostOut`: `id, author { id, username, display_name, avatar_url }, text,
image_url?, created_at, likes_count, liked_by_me, comments_count, comments?`.

Требования к фото:

- максимум одно на запись (ТЗ): валидация и в UI, и на сервере;
- лимит 3 МБ в UI, сжатие на клиенте до ~1600 px по длинной стороне;
- `accept="image/*"`, проверка MIME и реального содержимого на сервере.

Друзья: в UI есть заявки «входящие/исходящие», поиск и рекомендации.
Счётчик «общих друзей» — заглушка, для него нужен отдельный расчёт.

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

| Элемент | Событие | Заглушка | Ожидаемый вызов |
| --- | --- | --- | --- |
| «Войти» | submit формы | `loginWithEmail` | `POST /auth/login` |
| «Зарегистрироваться?» | click | — | переход с `state.email` |
| «Восстановить?» | click | — | `/recover` с `state.email` |
| «Создать аккаунт» | submit | `registerAccount` | `POST /auth/register` |
| OTP | ввод 6 цифр / вставка | `confirmEmailCode` | `POST /auth/verify-email` |
| «Отправить ещё раз» | click, 60 с | `resendEmailCode` | `POST /auth/resend-code` |
| «Отправить код» (recover) | submit | `requestRecoveryCode` | `POST /auth/password/forgot` |
| «Сохранить пароль» | submit | `resetPassword` | `POST /auth/password/reset` |

### Модули

| Элемент | Событие | Заглушка | Ожидаемый вызов |
| --- | --- | --- | --- |
| Лента при открытии | mount | `fetchFeed` | `GET /feed` |
| «Опубликовать» | submit композера | `createPost` | `POST /posts` (+ `POST /uploads` для фото) |
| Сердце | click | `toggleLike` | `POST`/`DELETE /posts/{id}/like` |
| «Комментировать» | submit | `addComment` | `POST /posts/{id}/comments` |
| Друзья при открытии | mount | `fetchFriends` | `GET /friends` |
| «Принять» / «Скрыть» | click | `respondToRequest` | `POST /friends/{id}/accept` / `decline` |
| «Добавить» | click | `sendRequest` | `POST /friends/{id}/request` |
| Поиск людей | ввод, debounce 260 мс | `searchPeople` | `GET /users/search?q=` |
| Профиль при открытии | mount | `fetchProfile` | `GET /users/{username}` |
| «Сохранить» в профиле | submit | `updateProfile` | `PATCH /users/me` |
| «Скачать PNG» | click | `drawCard` (canvas) | API не нужен |

Обработчики живут в страницах `src/pages/*.tsx`; вызовы — в `src/logic/*Stub.ts`.
Разметка и БЭМ-классы от логики не зависят.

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
- «машина времени» — 5 слоёв в `src/components/TimeMachine.tsx`; проигрывается
  один раз за сессию, скип по кнопке/Esc, повтор из футера главной и кита;
- генерация видео: `python3 scripts/generate_intro_video.py` (numpy, pillow, ffmpeg);
- картинки ленты: `python3 scripts/generate_post_images.py` → `public/media/posts`.

Новые пропорции добавляются в `VARIANTS` скрипта и в `INTRO_VARIANTS`.

### Бюджет производительности

Прототип проверялся на ноутбуке; после оптимизации в CSS не осталось дорогих
эффектов поверх видео:

- **убраны все `backdrop-filter`** (карточка входа, кнопки, панели) — размытие
  поверх играющего видео пересчитывалось каждый кадр и давало лаги; «стекло»
  теперь рисуется плотным градиентом и внутренней подсветкой;
- убрано `mix-blend-mode: overlay` у зерна фона (полноэкранное смешивание);
- у видео нет `will-change` и `transition` на `transform`; параллакс пишется
  через `requestAnimationFrame` и только на точном указателе;
- `.intro` изолирован `contain: layout paint style`;
- «машина времени»: убраны `filter: blur(28px)` у туманности и `drop-shadow`
  у планеты (заменены градиентами), `will-change` только у трёх движущихся слоёв;
- страницы приложения вообще не показывают видео: фон — статичные градиенты,
  верхняя панель без размытия, длинные страницы не анимируются;
- рекомендуется включить `prefers-reduced-motion` на слабых машинах фокус-группы —
  анимации сокращаются до 1 мс, остаётся статика.

---

## 8. Что не входит в этот этап

- реальная отправка писем и SMTP;
- чаты, видео и аудио, push-уведомления — запрещены ТЗ;
- тёмная/светлая темы — только тёмная космическая;
- модерация, жалобы, приватность профиля;
- серверная генерация карточек (сейчас всё в браузере).

---

## 9. Как проверить прототип

```bash
cd apps/web
npm install
npm run dev
```

Сценарии:

1. Войти с `demo@spacehack.app` / `Space#2026` → попадёте в ленту.
2. Войти с любой другой почтой → появится «Зарегистрироваться?».
3. Зарегистрироваться → ввести `123456` → успех.
4. «Восстановить?» → код `123456` → новый пароль.
5. Лента: поставить лайк, открыть комментарии, опубликовать пост с фото.
6. Друзья: вкладка «Заявки» → «Принять»; «Поиск» → найти человека.
7. Профиль: «Редактировать профиль» → изменить имя и био → сохранить.
8. Карточки: сменить шаблон/формат, приложить кадр, скачать PNG.
9. `?intro=on` — повторить «машину времени», `?intro=off` — сразу контент.

Демо-состояние живёт в памяти вкладки: перезагрузка возвращает исходные данные.
