import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { isApiMode } from '../api/config';
import { AppShell } from '../components/AppShell';
import { Avatar } from '../components/Avatar';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { PostCard } from '../components/PostCard';
import {
  deletePost,
  fetchFeed,
  fetchFriends,
  getCurrentUser,
  repostPost,
  repostsAvailable,
  userById,
} from '../logic/socialStub';
import type { FeedData, FriendsData, Person, Post, SocialUser } from '../logic/socialTypes';
import { plural } from '../lib/format';
import './feed.css';

const SEEN_KEY = 'spacehack.seenAuthors';

/** Кого из друзей уже смотрели: в ленте их иконки приглушаются. */
function readSeen(): string[] {
  try {
    const raw = window.localStorage.getItem(SEEN_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

/**
 * Лента: текст + максимум одно фото, лайки и комментарии.
 * Данные — из демо-заглушки, при интеграции меняется только слой logic/.
 */
export function FeedPage() {
  const navigate = useNavigate();
  const current = getCurrentUser();

  const [feed, setFeed] = useState<FeedData | null>(null);
  const [crew, setCrew] = useState<FriendsData | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [seen, setSeen] = useState<string[]>(readSeen);

  useEffect(() => {
    let alive = true;
    void fetchFeed().then((data) => {
      if (alive) setFeed(data);
    });
    void fetchFriends().then((data) => {
      if (alive) setCrew(data);
    });
    return () => {
      alive = false;
    };
  }, []);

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

  /** Репост: демо-логика кладёт в ленту новую запись с цитатой исходной. */
  const handleRepost = async (postId: string) => {
    setPublishError(null);
    try {
      const repost = await repostPost(postId);
      setFeed((data) =>
        data
          ? {
              posts: [repost, ...data.posts],
              authors: { ...data.authors, [current.id]: current },
            }
          : data,
      );
    } catch (error) {
      setPublishError(
        error instanceof Error ? error.message : 'Не удалось сделать репост.',
      );
    }
  };

  const posts = feed?.posts ?? [];

  /** Друзья, у которых есть посты: сверху — самые свежие, просмотренные гаснут. */
  type CrewItem = { person: Person; latest: Post; seen: boolean };
  const crewStrip = (crew?.friends ?? [])
    .map<CrewItem | null>((person) => {
      const latest = posts
        .filter((post) => post.authorId === person.id && !post.repostOf)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      return latest ? { person, latest, seen: seen.includes(person.id) } : null;
    })
    .filter((item): item is CrewItem => item !== null)
    .sort((a, b) => Number(a.seen) - Number(b.seen) || b.latest.createdAt.localeCompare(a.latest.createdAt))
    .slice(0, 10);

  const openFriend = (username: string, id: string) => {
    const next = seen.includes(id) ? seen : [...seen, id];
    setSeen(next);
    try {
      window.localStorage.setItem(SEEN_KEY, JSON.stringify(next));
    } catch {
      // приватный режим — просто не запоминаем
    }
    openAuthor(username);
  };

  return (
    <AppShell>
      <div className="feed">
        <div className="feed__column">
          {crewStrip.length > 0 && (
            <section className="feed-strip" aria-label="Друзья с постами">
              <p className="feed-strip__label">экипаж</p>
              <ul className="feed-strip__list">
                {crewStrip.map(({ person, seen: isSeen }) => (
                  <li key={person.id}>
                    <button
                      type="button"
                      className={
                        isSeen
                          ? 'feed-strip__item feed-strip__item--seen'
                          : 'feed-strip__item'
                      }
                      onClick={() => openFriend(person.username, person.id)}
                      title={`Открыть профиль ${person.name}`}
                    >
                      <span className="feed-strip__ring">
                        <Avatar user={person} size={46} />
                      </span>
                      <span className="feed-strip__name">{person.name.split(' ')[0]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {publishError && (
            <Notice tone="danger" icon="shield" title="Не получилось">
              {publishError}
            </Notice>
          )}

          {!feed && (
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
                    onRepost={() => void handleRepost(post.id)}
                    repostEnabled={repostsAvailable}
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
