# spaceHack

MVP соцсети: мобильное приложение (React Native / Expo), веб-клиент и бэкенд на
FastAPI. Без чатов, видео и аудио. Вход — по почте, подтверждение почты,
уникальный вход — анимация «машина времени»: варп-поле, циферблат и прибытие.

## Структура репозитория

```
spaceHack/
├─ backend/        # FastAPI + PostgreSQL
├─ apps/web/       # веб-клиент (React + Vite) поверх живого FastAPI
├─ src/            # Expo-приложение (iOS / Android)
├─ app.json        # конфиг Expo
├─ eas.json        # профили сборки EAS
└─ README.md
```

- `backend/` — FastAPI: аккаунты, пользователи, посты и лента.
- `apps/web/` — веб-версия: лендинг, вход, регистрация, подтверждение,
  восстановление, лента, друзья, профиль, генератор карточек.
- `src/` — мобильное приложение на Expo Router, тот же API.

## Веб-версия

```bash
cd apps/web
npm install
npm run dev      # http://localhost:5173
```

Сайт всегда работает с настоящим FastAPI: лента, посты, лайки, комментарии,
друзья и профиль сохраняются в PostgreSQL. Карточки собираются в браузере и
сохраняются в `localStorage`. Тестовых данных в интерфейсе нет — для работы
нужен запущенный бэкенд.

Укажите адрес API (по умолчанию — `http://localhost:8000` в dev-режиме):

```bash
cd apps/web
cp .env.example .env      # VITE_API_URL=http://localhost:8000
npm run dev
```

Запуск бэкенда:

```bash
cd backend
uvicorn app.main:app --reload --port 8000
```

Проверить с телефона в той же Wi-Fi: `npm run dev -- --host 0.0.0.0` и открыть
в браузере телефона адрес из вывода Vite (`http://<IP-компьютера>:5173`).

Подробности и карта экранов: [`apps/web/README.md`](apps/web/README.md).
Контракт для разработчика логики (что уже в API, а что нет):
[`apps/web/docs/logic-contract.md`](apps/web/docs/logic-contract.md).

### «Машина времени»

Сцена входа — canvas-варп (звёзды, летящие из центра), туманность, циферблат
с обратным отсчётом годов, планета и HUD. 4.6 секунды, скип по `Esc`, один раз
за сессию, уважает `prefers-reduced-motion`. `?intro=on` — проиграть
принудительно, `?intro=off` — сразу контент.

Фон после интро — локально сгенерированные видео под шесть пропорций экрана
(телефон, фолд, планшет, десктоп) и обратные версии. Скрипт:
`apps/web/scripts/generate_intro_video.py`.

## Мобильное приложение

Требуется Node 22 и `npm install` в корне.

```bash
npm install
npx expo start            # Expo Go / dev-сервер
npx expo run:android      # dev-сборка на устройстве/эмуляторе
npx expo run:ios          # только macOS + Xcode
```

Адрес API задаётся в `.env` (`EXPO_PUBLIC_API_URL`). Без него приложение
показывает ошибки сети — тестовых данных и заглушек в клиентах нет.

### «Машина времени» в приложении

Заставка (`src/screens/splash/TimeMachineSplash.tsx`) повторяет сценарий веба:
разгон, прыжок с отсчётом года и вспышкой, прибытие с логотипом и шкалой
этапов. 3 секунды, тап по экрану — пропуск, длительность задаёт
`SPLASH_DURATION`, её же читает `app/index.tsx`. Всё на `react-native-reanimated`:
варп-полосы, циферблат, туманность и ядро — обычные `View` без blur, canvas и
видео, поэтому заставка одинаково дешёвая на iOS и Android. При включённом
системном «Уменьшении движения» сразу показывается кадр прибытия.

### Сборка APK для Android

Нативные папки генерируются (Continuous Native Generation), руками их не
правим. Локальная release-сборка:

```bash
npx expo prebuild --platform android --no-install
cd android
./gradlew assembleRelease
```

Готовый файл: `android/app/build/outputs/apk/release/app-release.apk`
(собран 15.12.2026, ~99 МБ — универсальный APK под все ABI сразу).
Debug-вариант — `./gradlew assembleDebug`. Для проверки хватает
debug-подписи, для публикации нужен свой keystore в
`android/gradle.properties`, но папки `android/` и `ios/` не хранятся в
репозитории: они генерируются prebuild. Манифест собирается из `app.json`,
камера и микрофон вырезаны (`tools:node="remove"`) — по ТЗ нет видео и
аудио, из разрешений остаются интернет и чтение галереи для одного фото.

### Сборка для iOS

На Linux iOS не собрать. Варианты:

```bash
# облако EAS (нужен аккаунт expo.dev)
bunx eas-cli build --platform ios --profile production
bunx eas-cli submit --platform ios

# или локально на macOS
npx expo prebuild --platform ios
npx expo run:ios --configuration Release
```

`eas.json` уже содержит профили `development` (dev-client),
`preview` (внутренняя сборка, Android — APK) и `production`
(Android — AAB, iOS — App Store).

## Бэкенд

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

export DATABASE_URL='postgresql+asyncpg://app:app@localhost:5432/app'
export JWT_SECRET='dev-secret'
alembic upgrade head
./run_dev.sh          # 0.0.0.0:8000 — доступно с телефона в той же Wi-Fi
```

`run_dev.sh` печатает IP компьютера и слушает всю локальную сеть. Письмо
подтверждения ведёт на `FRONTEND_EMAIL_CONFIRM_URL` (по умолчанию
`http://localhost:3000/confirm-email`); для веба укажите
`http://localhost:5173/confirm-email`.

### Тест с телефона в локальной сети

1. PostgreSQL: `docker compose up -d db` (или свой сервер на 5432).
2. API: `./run_dev.sh` и разрешите порт: `sudo ufw allow 8000/tcp`.
3. Веб: `cd apps/web && npm run dev -- --host 0.0.0.0`, затем
   `sudo ufw allow 5173/tcp`.
4. На телефоне откройте `http://<IP-компьютера>:5173` (не `localhost`).
5. В Android-приложении на экране входа откройте «Сервер для теста», введите
   `<IP-компьютера>:8000` и нажмите «Проверить связь» — `/health` покажет,
   отвечает ли API и база.

Что уже есть в API:

```http
POST /api/v1/auth/register | login | refresh | logout | logout-all
POST /api/v1/auth/forgot-password | reset-password | change-password
GET  /api/v1/auth/confirm-email?token= | POST /api/v1/auth/resend-confirmation
GET  /api/v1/users/me | PATCH /api/v1/users/me | POST /api/v1/users/me/avatar
GET  /api/v1/users/{uuid} | GET /api/v1/users/{uuid}/profile
GET  /api/v1/feed | POST /api/v1/posts | GET /api/v1/posts/{id} | DELETE /api/v1/posts/{id}
POST/DELETE /api/v1/posts/{id}/like | GET/POST /api/v1/posts/{id}/comments
GET/POST /api/v1/friends | /api/v1/friends/requests (+ accept/decline/cancel/respond/search)
GET/POST /api/v1/cards | GET/DELETE /api/v1/cards/{id}
```

Подключено к API: регистрация/вход, профиль, лента, друзья, лайки, комментарии,
подтверждение почты и восстановление пароля. Карточки — локальный конструктор
веб-клиента. Вне MVP и не реализовано: репосты, блокировки, приватность профиля,
2FA и оформление обложки. Детали —
[`apps/web/docs/logic-contract.md`](apps/web/docs/logic-contract.md).

## Команда

- бэкенд и логика — `backend/` и Expo-приложение в корне;
- дизайн и вёрстка — `apps/web`.
