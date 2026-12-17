import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
  userById,
} from '../logic/socialStub';
import type { FeedData, FriendsData, Person, Post, SocialUser } from '../logic/socialTypes';
import { plural } from '../lib/format';
import './feed.css';

export function FeedPage() {
  const navigate = useNavigate();
  const current = getCurrentUser();

  const [feed, setFeed] = useState<FeedData | null>(null);
  const [crew, setCrew] = useState<FriendsData | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);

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

  const posts = feed?.posts ?? [];

  type CrewItem = { person: Person; latest: Post };
  const crewStrip = (crew?.friends ?? [])
    .map<CrewItem | null>((person) => {
      const latest = posts
        .filter((post) => post.authorId === person.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      return latest ? { person, latest } : null;
    })
    .filter((item): item is CrewItem => item !== null)
    .sort((a, b) => b.latest.createdAt.localeCompare(a.latest.createdAt))
    .slice(0, 10);

  return (
    <AppShell>
      <div className="feed">
        <div className="feed__column">
          {crewStrip.length > 0 && (
            <section className="feed-strip" aria-label="Друзья с постами">
              <p className="feed-strip__label">экипаж</p>
              <ul className="feed-strip__list">
                {crewStrip.map(({ person }) => (
                  <li key={person.id}>
                    <button
                      type="button"
                      className="feed-strip__item"
                      onClick={() => openAuthor(person.username)}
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
        </aside>
      </div>
    </AppShell>
  );
}
