import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { isApiMode } from '../api/config';
import { AppShell } from '../components/AppShell';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { PostCard } from '../components/PostCard';
import {
  createPost,
  deletePost,
  fetchFeed,
  fetchFriends,
  getCurrentUser,
  userById,
} from '../logic/socialStub';
import type { FeedData, FriendsData, SocialUser } from '../logic/socialTypes';
import { plural } from '../lib/format';
import './feed.css';

const POST_LIMIT = 600;
const PHOTO_LIMIT = 5 * 1024 * 1024;

/**
 * Лента: текст + максимум одно фото, лайки и комментарии.
 * Данные — из демо-заглушки, при интеграции меняется только слой logic/.
 */
export function FeedPage() {
  const navigate = useNavigate();
  const current = getCurrentUser();

  const [feed, setFeed] = useState<FeedData | null>(null);
  const [crew, setCrew] = useState<FriendsData | null>(null);
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    let alive = true;
    void fetchFeed()
      .then((data) => {
        if (alive) {
          setLoadError(null);
          setFeed(data);
        }
      })
      .catch((error: unknown) => {
        if (alive) {
          setLoadError(
            error instanceof Error ? error.message : 'Не удалось загрузить ленту.',
          );
        }
      });
    void fetchFriends()
      .then((data) => {
        if (alive) setCrew(data);
      })
      .catch(() => {
        // демо-раздел друзей не должен ломать ленту
      });
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  const openAuthor = (username: string) => {
    navigate(username === current.username ? '/me' : `/profile/${username}`);
  };

  const people = useMemo(() => {
    const map: Record<string, SocialUser> = {};
    if (feed) {
      Object.values(feed.authors).forEach((person) => {
        map[person.id] = person;
      });
      feed.posts.forEach((post) => {
        post.comments.forEach((comment) => {
          const author = userById(comment.authorId);
          if (author) map[author.id] = author;
        });
      });
    }
    map[current.id] = current;
    return map;
  }, [feed, current]);

  const handlePhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setPhotoError('Можно приложить только изображение.');
      return;
    }
    if (file.size > PHOTO_LIMIT) {
      setPhotoError('Фото больше 5 МБ — выберите файл поменьше.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setPhotoError(null);
      setPhoto(String(reader.result));
    };
    reader.readAsDataURL(file);
  };

  const handlePublish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = text.trim();
    if ((!value && !photo) || publishing) return;

    setPublishing(true);
    setPublishError(null);
    try {
      const post = await createPost({ text: value, ...(photo ? { image: photo } : {}) });
      setFeed((data) =>
        data
          ? {
              posts: [post, ...data.posts],
              authors: { ...data.authors, [current.id]: current },
            }
          : data,
      );
      setText('');
      setPhoto(null);
    } catch (error) {
      setPublishError(
        error instanceof Error ? error.message : 'Не удалось опубликовать запись.',
      );
    } finally {
      setPublishing(false);
    }
  };

  const handleDelete = async (postId: string) => {
    try {
      await deletePost(postId);
      setFeed((data) =>
        data ? { ...data, posts: data.posts.filter((post) => post.id !== postId) } : data,
      );
    } catch {
      setPublishError('Не удалось удалить запись.');
    }
  };

  const posts = feed?.posts ?? [];

  return (
    <AppShell>
      <div className="feed">
        <div className="feed__column">
          <form className="composer" onSubmit={handlePublish}>
            <div className="composer__top">
              <Avatar user={current} size={40} />
              <textarea
                className="composer__input"
                value={text}
                onChange={(event) => setText(event.target.value.slice(0, POST_LIMIT))}
                placeholder={`Что нового, ${current.name.split(' ')[0]}?`}
                rows={2}
                maxLength={POST_LIMIT}
                aria-label="Текст новой записи"
              />
            </div>

            {photo && (
              <div className="composer__preview">
                <img className="composer__image" src={photo} alt="Приложенное фото" />
                <button
                  type="button"
                  className="composer__remove"
                  onClick={() => setPhoto(null)}
                  aria-label="Убрать фото"
                >
                  <Icon name="close" size={15} />
                </button>
              </div>
            )}

            {photoError && (
              <p className="composer__error" role="alert">{photoError}</p>
            )}

            <div className="composer__bottom">
              <label className="composer__attach">
                <input
                  className="visually-hidden"
                  type="file"
                  accept="image/*"
                  onChange={handlePhoto}
                />
                <Icon name="image" size={17} />
                <span>Фото</span>
              </label>

              <span className="composer__count">
                {text.length > 0 ? `${text.length} / ${POST_LIMIT}` : 'одно фото на запись'}
              </span>

              <Button
                type="submit"
                size="sm"
                disabled={(!text.trim() && !photo) || publishing}
                loading={publishing}
                icon="arrow-right"
              >
                Опубликовать
              </Button>
            </div>
          </form>

          {publishError && (
            <Notice tone="danger" icon="shield" title="Не получилось">
              {publishError}
            </Notice>
          )}

          {loadError && (
            <Notice
              tone="danger"
              icon="shield"
              title="Лента не загрузилась"
              action={
                <Button variant="link" onClick={() => setReloadKey((value) => value + 1)}>
                  Повторить →
                </Button>
              }
            >
              {loadError}
            </Notice>
          )}

          {!feed && !loadError && (
            <div className="feed__skeleton" aria-hidden="true">
              {[0, 1, 2].map((index) => (
                <div className="feed__skeleton-card" key={index} />
              ))}
            </div>
          )}

          {feed && posts.length === 0 && (
            <div className="feed__empty">
              <Icon name="feed" size={26} />
              <p>Пока пусто. Первая запись — ваша.</p>
            </div>
          )}

          <ul className="feed__list">
            {posts.map((post) => {
              const author = feed?.authors[post.authorId] ?? userById(post.authorId);
              if (!author) return null;
              return (
                <li key={post.id}>
                  <PostCard
                    post={post}
                    author={author}
                    people={people}
                    onOpenAuthor={openAuthor}
                    onDelete={
                      post.authorId === current.id
                        ? () => void handleDelete(post.id)
                        : undefined
                    }
                  />
                </li>
              );
            })}
          </ul>
        </div>

        <aside className="feed__aside">
          {!isApiMode && (
            <section className="feed-card">
              <h2 className="feed-card__title">Экипаж</h2>
              <ul className="feed-card__people">
                {(crew?.friends ?? []).slice(0, 4).map((friend) => (
                  <li key={friend.id}>
                    <Link className="feed-person" to={`/profile/${friend.username}`}>
                      <Avatar user={friend} size={34} />
                      <span className="feed-person__meta">
                        <span className="feed-person__name">{friend.name}</span>
                        <span className="feed-person__sub">@{friend.username}</span>
                      </span>
                    </Link>
                  </li>
                ))}
                {!crew && <li className="feed-card__ghost">Загружаем экипаж…</li>}
              </ul>

              <Link className="feed-card__link" to="/friends">
                {crew && crew.incoming.length > 0
                  ? `${crew.incoming.length} ${plural(crew.incoming.length, 'заявка', 'заявки', 'заявок')} в друзья`
                  : 'Все друзья и поиск'}
                <Icon name="arrow-right" size={15} />
              </Link>
            </section>
          )}
          <section className="feed-card feed-card--accent">
            <span className="feed-card__eyebrow">карточка дня</span>
            <p className="feed-card__text">
              Соберите воспоминание из текста и одного кадра — и сохраните карточкой.
            </p>
            <Link className="feed-card__cta" to="/cards">
              Собрать карточку
              <Icon name="sparkles" size={16} />
            </Link>
          </section>

          <p className="feed__note">
            {isApiMode
              ? 'Режим API: посты, фото и профиль идут в FastAPI. Лайки, комментарии и друзья — локальные: эндпоинтов пока нет.'
              : 'Демо: посты, лайки и комментарии живут в памяти вкладки. Логика — в src/logic/socialStub.ts.'}
          </p>
        </aside>
      </div>
    </AppShell>
  );
}
