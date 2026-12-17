# Запуск и сборка spaceHack

Инструкция для разработчика: как поднять бэкенд и веб, запустить мобильное
приложение, собрать APK и что уже умеет API.

## Содержание

- [Бэкенд](#бэкенд)
- [Веб-версия](#веб-версия)
- [Мобильное приложение](#мобильное-приложение)
- [Сборка Android](#сборка-android)
- [iOS](#ios)
- [API](#api)

## Бэкенд

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# переменные окружения (значения подставьте свои)
export DATABASE_URL='postgresql+asyncpg://user:password@localhost:5432/spacehack'
export JWT_SECRET='change-me'
export SMTP_HOST='smtp.example.com'
export SMTP_USER='no-reply@example.com'
export SMTP_PASSWORD='change-me'

alembic upgrade head
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Swagger-документация — `http://localhost:8000/docs`.

## Веб-версия

```bash
cd frontend/apps/web
npm install
cp .env.example .env     # VITE_API_URL=http://localhost:8000
npm run dev
```

## Мобильное приложение

```bash
cd frontend
npm install
npx expo start           # Expo Go или dev-сервер
npx expo run:android     # сборка на устройстве / эмуляторе
```

Адрес API задаётся в одном месте — `frontend/server.config.ts`:

```ts
export const SERVER_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'https://api.example.com')
  .replace(/\/+$/, '');
```

Можно не редактировать файл, а передать адрес при сборке:
`EXPO_PUBLIC_API_URL=https://api.example.com`.

## Сборка Android

```bash
cd frontend
npx expo prebuild --platform android --no-install

cd android
ANDROID_HOME=$HOME/Android/Sdk ./gradlew assembleRelease \
  -PreactNativeArchitectures=arm64-v8a,armeabi-v7a \
  -Pexpo.useLegacyPackaging=true
```

Готовый файл — `frontend/android/app/build/outputs/apk/release/app-release.apk`
(один APK под `arm64-v8a` и `armeabi-v7a`, около 26 МБ).
Скрипт-сокращение: `npm run build:apk` в `frontend/`.

## iOS

На Linux iOS не собрать. Варианты — облако EAS или macOS:

```bash
npx eas-cli build --platform ios --profile production
npx eas-cli submit --platform ios
```

## API

```http
POST /api/v1/auth/register | login | refresh | logout
POST /api/v1/auth/confirm-email | forgot-password | reset-password
GET  /api/v1/users/me | PATCH /api/v1/users/me | POST /api/v1/users/me/avatar
GET  /api/v1/users/{id}/profile
GET  /api/v1/feed | POST /api/v1/posts | DELETE /api/v1/posts/{id}
POST /api/v1/posts/{id}/like | GET/POST /api/v1/posts/{id}/comments
GET/POST /api/v1/friends (+ заявки, поиск, ответы)
GET/POST /api/v1/cards | GET/DELETE /api/v1/cards/{id}
```

Полная схема и примеры запросов — в Swagger: `http://localhost:8000/docs`.
