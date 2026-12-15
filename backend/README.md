# Lean MVP API

Строго урезанный бэкенд соцсети по ТЗ: FastAPI + PostgreSQL (async SQLAlchemy 2.0), JWT,
загрузка файлов и генерация карточек через Pillow. Swagger — `/docs`, OpenAPI — `/openapi.json`.

## Модули ТЗ

| Модуль | Что реализовано |
| --- | --- |
| Регистрация (Email) | `POST /auth/register`, `POST /auth/login`, refresh/logout, подтверждение почты ссылкой |
| Профиль | `GET/PATCH /users/me`, `POST /users/me/avatar`, публичный `GET /users/{id}` |
| Лента | `GET /feed`, `POST /posts` (текст + одно фото), `GET/DELETE /posts/{id}` |
| Друзья | заявки, принятие/отклонение/отмена, список друзей, статус, поиск людей |
| Лайки | `POST/DELETE /posts/{id}/like`, список лайкнувших |
| Комментарии | создание/список/удаление (автор комментария или автор поста) |
| Карточки | `POST /cards` с серверной генерацией JPEG (cosmic/retro/minimal), список/просмотр/удаление |

Лента и `GET /posts/{id}` дополнительно отдают `likes_count`, `comments_count` и
`liked_by_me` (если передан `Authorization: Bearer …`).

## Эндпоинты

```
POST   /api/v1/auth/register            POST   /api/v1/auth/login
POST   /api/v1/auth/refresh             POST   /api/v1/auth/logout | /auth/logout-all
POST   /api/v1/auth/confirm-email       POST   /api/v1/auth/resend-confirmation
POST   /api/v1/auth/forgot-password     POST   /api/v1/auth/reset-password
POST   /api/v1/auth/change-password

GET    /api/v1/users/me                 PATCH  /api/v1/users/me
POST   /api/v1/users/me/avatar          GET    /api/v1/users/{user_id}
GET    /api/v1/users/{user_id}/profile

GET    /api/v1/feed                     POST   /api/v1/posts
GET    /api/v1/posts/{post_id}          DELETE /api/v1/posts/{post_id}

POST   /api/v1/posts/{post_id}/like     DELETE /api/v1/posts/{post_id}/like
GET    /api/v1/posts/{post_id}/likes

GET    /api/v1/posts/{post_id}/comments POST   /api/v1/posts/{post_id}/comments
DELETE /api/v1/comments/{comment_id}

GET    /api/v1/friends                  GET    /api/v1/friends/search?q=
POST   /api/v1/friends/requests         GET    /api/v1/friends/requests
GET    /api/v1/friends/requests/outgoing
POST   /api/v1/friends/requests/{id}/accept | /decline | /respond
DELETE /api/v1/friends/requests/{id}    DELETE /api/v1/friends/{friend_id}
GET    /api/v1/friends/status/{user_id}

POST   /api/v1/cards                    GET    /api/v1/cards
GET    /api/v1/cards/{card_id}          DELETE /api/v1/cards/{card_id}
```

## Запуск

```bash
cd backend
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload
```

Нужны PostgreSQL и `.env` (см. `.env` / `app/config.py`): `DATABASE_URL`, JWT-секреты,
SMTP, `UPLOAD_DIR`, `FRONTEND_EMAIL_CONFIRM_URL`.

## Тесты

```bash
pip install -r requirements-dev.txt
alembic upgrade head
pytest -q
```

Тесты интеграционные: поднимают приложение через `TestClient`, используют рабочую БД и
удаляют за собой пользователей с префиксом `test-smoke-…`. Загрузки пишутся во временную
папку (`UPLOAD_DIR`), поэтому `uploads/` не засоряется.

## Docker

```bash
docker compose up --build
```

Compose поднимает PostgreSQL и backend, прогоняет `alembic upgrade head` и стартует
uvicorn на `http://localhost:8000`. В образ устанавливаются DejaVu-шрифты для кириллицы
в карточках; кастомные шрифты можно задать через `CARD_FONT_REGULAR` / `CARD_FONT_BOLD`.

## Ограничения MVP

- В посте текст + максимум одно фото; сервер принимает `image/jpeg`, `image/png`,
  `image/webp` до 5 МБ (`app/services/storage.py`).
- Нет чатов, видео, аудио и пушей — по ТЗ.
- Сброс пароля — по 6-значному коду из письма; подтверждение почты — по ссылке
  (`GET /auth/confirm-email?token=…`).
- Карточки генерируются на сервере и лежат в `uploads/cards`, шаблоны:
  `cosmic`, `retro`, `minimal`.
- Публичные данные (лента, пост, профиль, лайкнувшие, комментарии, карточка) доступны без
  токена; действия пользователя требуют Bearer-токен.
