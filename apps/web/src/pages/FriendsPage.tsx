import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import {
  fetchFriends,
  friendsAvailable,
  getCurrentUser,
  respondToRequest,
  searchPeople,
  sendRequest,
} from '../logic/socialStub';
import type { FriendsData, FriendTab, Person } from '../logic/socialTypes';
import { plural } from '../lib/format';
import './friends.css';

const TABS: { key: FriendTab; label: string }[] = [
  { key: 'friends', label: 'Друзья' },
  { key: 'incoming', label: 'Заявки' },
  { key: 'search', label: 'Поиск' },
];

export function FriendsPage() {
  const navigate = useNavigate();
  const current = getCurrentUser();

  const [data, setData] = useState<FriendsData | null>(null);
  const [tab, setTab] = useState<FriendTab>('friends');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Person[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void fetchFriends().then((next) => {
      if (alive) setData(next);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (tab !== 'search') return;
    const value = query.trim();
    if (value.length < 2) {
      // oxlint-disable-next-line react/set-state-in-effect -- синхронизация с полем поиска
      setResults(null);
      setSearching(false);
      return;
    }

    // oxlint-disable-next-line react/set-state-in-effect -- запрос уходит по таймеру
    setSearching(true);
    const timer = window.setTimeout(() => {
      void searchPeople(value).then((people) => {
        setResults(people);
        setSearching(false);
      });
    }, 260);

    return () => window.clearTimeout(timer);
  }, [query, tab]);

  const apply = (next: FriendsData) => setData(next);

  const accept = async (person: Person) => {
    setBusyId(person.id);
    try {
      apply(await respondToRequest(person.id, true));
    } finally {
      setBusyId(null);
    }
  };

  const decline = async (person: Person) => {
    setBusyId(person.id);
    try {
      apply(await respondToRequest(person.id, false));
    } finally {
      setBusyId(null);
    }
  };

  const add = async (person: Person) => {
    setBusyId(person.id);
    try {
      apply(await sendRequest(person.id));
    } finally {
      setBusyId(null);
    }
  };

  const openProfile = (person: Person) => {
    navigate(person.username === current.username ? '/me' : `/profile/${person.username}`);
  };

  const actionFor = (person: Person) => {
    if (person.relation === 'friend') {
      return <span className="person-card__status">в друзьях</span>;
    }
    if (person.relation === 'incoming') {
      return (
        <span className="person-card__actions">
          <Button size="sm" onClick={() => void accept(person)} disabled={busyId === person.id}>
            Принять
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void decline(person)}
            disabled={busyId === person.id}
          >
            Скрыть
          </Button>
        </span>
      );
    }
    if (person.relation === 'outgoing') {
      return <span className="person-card__status">заявка отправлена</span>;
    }
    return (
      <Button size="sm" variant="ghost" onClick={() => void add(person)} disabled={busyId === person.id}>
        Добавить
      </Button>
    );
  };

  const friends = data?.friends ?? [];
  const incoming = data?.incoming ?? [];
  const suggested = data?.suggested ?? [];

  const onSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
  };

  return (
    <AppShell>
      <div className="friends">
        <header className="friends__head">
          <h1 className="friends__title">Друзья</h1>
          <p className="friends__lead">
            Экипаж, заявки и поиск людей. Никаких чатов — только лента и карточки.
          </p>
        </header>

        {!friendsAvailable && (
          <Notice tone="info" icon="users" title="Друзья пока не подключены к API">
            В бэкенде нет эндпоинтов друзей, заявок и поиска людей. Раздел остаётся
            дизайн-макетом: списки появятся, когда API добавит /friends и /users/search.
          </Notice>
        )}

        <div className="friends__tabs" role="tablist" aria-label="Разделы друзей">
          {TABS.map((item) => {
            const count = item.key === 'friends'
              ? friends.length
              : item.key === 'incoming'
                ? incoming.length
                : 0;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={tab === item.key}
                className={tab === item.key ? 'friends__tab friends__tab--active' : 'friends__tab'}
                onClick={() => setTab(item.key)}
              >
                {item.label}
                {count > 0 && <span className="friends__tab-count">{count}</span>}
              </button>
            );
          })}
        </div>

        {!data && <p className="friends__ghost">Собираем экипаж…</p>}

        {data && tab === 'friends' && (
          <>
            {friends.length === 0 ? (
              <p className="friends__ghost">Пока никого. Найдите людей во вкладке «Поиск».</p>
            ) : (
              <ul className="friends__grid">
                {friends.map((person) => (
                  <li className="person-card" key={person.id}>
                    <button
                      type="button"
                      className="person-card__main"
                      onClick={() => openProfile(person)}
                    >
                      <Avatar user={person} size={48} />
                      <span className="person-card__meta">
                        <span className="person-card__name">{person.name}</span>
                        <span className="person-card__sub">@{person.username}</span>
                      </span>
                    </button>
                    <p className="person-card__bio">{person.bio}</p>
                    <div className="person-card__footer">
                      <span className="person-card__mutual">
                        {person.mutualFriends} {plural(person.mutualFriends, 'общий друг', 'общих друга', 'общих друзей')}
                      </span>
                      {actionFor(person)}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {suggested.length > 0 && (
              <section className="friends__suggest">
                <h2 className="friends__subtitle">Возможно, знакомы</h2>
                <ul className="friends__grid">
                  {suggested.map((person) => (
                    <li className="person-card person-card--suggest" key={person.id}>
                      <button
                        type="button"
                        className="person-card__main"
                        onClick={() => openProfile(person)}
                      >
                        <Avatar user={person} size={40} />
                        <span className="person-card__meta">
                          <span className="person-card__name">{person.name}</span>
                          <span className="person-card__sub">@{person.username}</span>
                        </span>
                      </button>
                      <div className="person-card__footer">
                        <span className="person-card__mutual">{person.location}</span>
                        {actionFor(person)}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}

        {data && tab === 'incoming' && (
          <>
            {incoming.length === 0 ? (
              <p className="friends__ghost">Новых заявок нет.</p>
            ) : (
              <ul className="friends__grid">
                {incoming.map((person) => (
                  <li className="person-card person-card--request" key={person.id}>
                    <button
                      type="button"
                      className="person-card__main"
                      onClick={() => openProfile(person)}
                    >
                      <Avatar user={person} size={48} />
                      <span className="person-card__meta">
                        <span className="person-card__name">{person.name}</span>
                        <span className="person-card__sub">@{person.username}</span>
                      </span>
                    </button>
                    <p className="person-card__bio">{person.bio}</p>
                    <div className="person-card__footer">
                      <span className="person-card__mutual">
                        {person.mutualFriends} {plural(person.mutualFriends, 'общий друг', 'общих друга', 'общих друзей')}
                      </span>
                      {actionFor(person)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {tab === 'search' && (
          <section className="friends__search">
            <form className="friends__search-form" onSubmit={onSearchSubmit} role="search">
              <span className="friends__search-icon" aria-hidden="true">
                <Icon name="search" size={17} />
              </span>
              <input
                className="friends__search-input"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Имя или @username"
                aria-label="Поиск людей"
                autoComplete="off"
              />
            </form>

            {query.trim().length < 2 && (
              <p className="friends__ghost">Введите хотя бы два символа.</p>
            )}
            {searching && <p className="friends__ghost">Ищем на орбите…</p>}

            {results && !searching && results.length === 0 && (
              <p className="friends__ghost">Никого не нашли. Попробуйте другое имя.</p>
            )}

            {results && results.length > 0 && (
              <ul className="friends__grid">
                {results.map((person) => (
                  <li className="person-card" key={person.id}>
                    <button
                      type="button"
                      className="person-card__main"
                      onClick={() => openProfile(person)}
                    >
                      <Avatar user={person} size={44} />
                      <span className="person-card__meta">
                        <span className="person-card__name">{person.name}</span>
                        <span className="person-card__sub">@{person.username}</span>
                      </span>
                    </button>
                    <p className="person-card__bio">{person.bio}</p>
                    <div className="person-card__footer">
                      <span className="person-card__mutual">{person.location}</span>
                      {actionFor(person)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}
