import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import {
  blocksAvailable,
  blockUser,
  cancelRequest,
  fetchFriends,
  getCurrentUser,
  removeFriend,
  respondToRequest,
  searchPeople,
  sendRequest,
  unblockUser,
} from '../logic/socialStub';
import type { FriendsData, FriendTab, Person } from '../logic/socialTypes';
import { plural } from '../lib/format';
import './friends.css';

const TABS: { key: FriendTab; label: string }[] = [
  { key: 'friends', label: 'Друзья' },
  { key: 'incoming', label: 'Входящие' },
  { key: 'outgoing', label: 'Исходящие' },
  { key: 'blocked', label: 'Чёрный список' },
  { key: 'search', label: 'Поиск' },
];

const VISIBLE_TABS = TABS.filter((item) => blocksAvailable || item.key !== 'blocked');

const EMPTY: Record<Exclude<FriendTab, 'search'>, string> = {
  friends: 'Пока никого. Найдите людей во вкладке «Поиск».',
  incoming: 'Входящих заявок нет.',
  outgoing: 'Вы ещё не отправляли заявок.',
  blocked: 'Чёрный список пуст.',
};

export function FriendsPage() {
  const navigate = useNavigate();
  const current = getCurrentUser();

  const [data, setData] = useState<FriendsData | null>(null);
  const [tab, setTab] = useState<FriendTab>('friends');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Person[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Индикатор вкладок: измеряем кнопку и плавно ведём под ней линейку.
  const tabsRef = useRef<HTMLDivElement>(null);
  const [marker, setMarker] = useState({ left: 0, width: 0 });

  const measureTab = useCallback(() => {
    const list = tabsRef.current;
    if (!list) return;
    const activeButton = list.querySelector<HTMLButtonElement>('[aria-selected="true"]');
    if (!activeButton) return;
    setMarker({ left: activeButton.offsetLeft, width: activeButton.offsetWidth });
  }, []);

  useEffect(() => {
    measureTab();
  }, [tab, measureTab]);

  useEffect(() => {
    const onResize = () => measureTab();
    window.addEventListener('resize', onResize);
    // Шрифты подгружаются позже — после них ширины вкладок меняются.
    void document.fonts.ready.then(measureTab);
    return () => window.removeEventListener('resize', onResize);
  }, [measureTab]);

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

  const act = async (person: Person, action: (id: string) => Promise<FriendsData>) => {
    setBusyId(person.id);
    try {
      apply(await action(person.id));
    } finally {
      setBusyId(null);
    }
  };

  const accept = (person: Person) => act(person, (id) => respondToRequest(id, true));
  const decline = (person: Person) => act(person, (id) => respondToRequest(id, false));
  const add = (person: Person) => act(person, sendRequest);
  const cancel = (person: Person) => act(person, cancelRequest);
  const unfriend = (person: Person) => act(person, removeFriend);
  const block = (person: Person) => act(person, blockUser);
  const unblock = (person: Person) => act(person, unblockUser);

  const openProfile = (person: Person) => {
    navigate(person.username === current.username ? '/me' : `/profile/${person.username}`);
  };

  const actionFor = (person: Person) => {
    const busy = busyId === person.id;

    if (person.relation === 'friend') {
      return (
        <span className="person-card__actions">
          <span className="person-card__status">в друзьях</span>
          <button type="button" className="person-card__link" onClick={() => void unfriend(person)} disabled={busy}>
            Убрать
          </button>
        </span>
      );
    }

    if (person.relation === 'incoming') {
      return (
        <span className="person-card__actions">
          <Button size="sm" onClick={() => void accept(person)} disabled={busy}>
            Принять
          </Button>
          <Button size="sm" variant="ghost" onClick={() => void decline(person)} disabled={busy}>
            Скрыть
          </Button>
        </span>
      );
    }

    if (person.relation === 'outgoing') {
      return (
        <span className="person-card__actions">
          <span className="person-card__status">заявка отправлена</span>
          <button type="button" className="person-card__link" onClick={() => void cancel(person)} disabled={busy}>
            Отменить
          </button>
        </span>
      );
    }

    if (person.relation === 'blocked') {
      return (
        <span className="person-card__actions">
          <Button size="sm" variant="ghost" onClick={() => void unblock(person)} disabled={busy}>
            Разблокировать
          </Button>
        </span>
      );
    }

    return (
      <span className="person-card__actions">
        <Button size="sm" variant="ghost" onClick={() => void add(person)} disabled={busy}>
          Добавить
        </Button>
        {blocksAvailable && (
          <button type="button" className="person-card__link" onClick={() => void block(person)} disabled={busy}>
            Блокировать
          </button>
        )}
      </span>
    );
  };

  const renderPerson = (person: Person, variant?: 'request' | 'suggest') => (
    <li
      className={[
        'person-card',
        variant === 'request' ? 'person-card--request' : '',
        variant === 'suggest' ? 'person-card--suggest' : '',
      ].filter(Boolean).join(' ')}
      key={person.id}
    >
      <button type="button" className="person-card__main" onClick={() => openProfile(person)}>
        <Avatar user={person} size={variant === 'suggest' ? 40 : 48} />
        <span className="person-card__meta">
          <span className="person-card__name">{person.name}</span>
          <span className="person-card__sub">@{person.username}</span>
        </span>
      </button>
      {variant !== 'suggest' && <p className="person-card__bio">{person.bio}</p>}
      <div className="person-card__footer">
        <span className="person-card__mutual">
          {variant === 'suggest'
            ? person.location
            : `${person.mutualFriends} ${plural(person.mutualFriends, 'общий друг', 'общих друга', 'общих друзей')}`}
        </span>
        {actionFor(person)}
      </div>
    </li>
  );

  const friends = data?.friends ?? [];
  const incoming = data?.incoming ?? [];
  const outgoing = data?.outgoing ?? [];
  const blocked = data?.blocked ?? [];
  const suggested = data?.suggested ?? [];

  const counts: Record<FriendTab, number> = {
    friends: friends.length,
    incoming: incoming.length,
    outgoing: outgoing.length,
    blocked: blocked.length,
    search: 0,
  };

  const lists: Record<'incoming' | 'outgoing' | 'blocked', Person[]> = {
    incoming,
    outgoing,
    blocked,
  };

  const onSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
  };

  return (
    <AppShell>
      <div className="friends">
        {/* Заголовок начинается там же, где текст внутри карточек: по --pad-block. */}
        <header className="friends__head">
          <span className="eyebrow">экипаж · заявки · поиск</span>
          <h1 className="friends__title">Друзья</h1>
          <p className="friends__lead">
            Экипаж, заявки в обе стороны и чёрный список. Никаких чатов — только лента и карточки.
          </p>
        </header>

        <div className="friends__tabs" role="tablist" aria-label="Разделы друзей" ref={tabsRef}>
          <span
            className="friends__tab-marker"
            aria-hidden="true"
            style={{ left: `${marker.left}px`, width: `${marker.width}px` }}
          />
          {VISIBLE_TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={tab === item.key}
              className={tab === item.key ? 'friends__tab friends__tab--active' : 'friends__tab'}
              onClick={() => setTab(item.key)}
            >
              {item.label}
              {counts[item.key] > 0 && <span className="friends__tab-count">{counts[item.key]}</span>}
            </button>
          ))}
        </div>

        {!data && <p className="friends__ghost">Собираем экипаж…</p>}

        {/* Содержимое вкладки переезжает/проявляется: key перезапускает анимацию. */}
        {data && (
          <div className="friends__panel" key={tab}>
            {tab === 'friends' && (
              <>
                {friends.length === 0 ? (
                  <p className="friends__ghost">{EMPTY.friends}</p>
                ) : (
                  <ul className="friends__grid">{friends.map((person) => renderPerson(person))}</ul>
                )}

                {suggested.length > 0 && (
                  <section className="friends__suggest">
                    <h2 className="friends__subtitle">Возможно, знакомы</h2>
                    <ul className="friends__grid">
                      {suggested.map((person) => renderPerson(person, 'suggest'))}
                    </ul>
                  </section>
                )}
              </>
            )}

            {tab === 'incoming' && (
              <>
                <p className="friends__note">
                  Эти люди хотят добавить вас в друзья. Заявку можно принять или скрыть.
                </p>
                {incoming.length === 0 ? (
                  <p className="friends__ghost">{EMPTY.incoming}</p>
                ) : (
                  <ul className="friends__grid">
                    {incoming.map((person) => renderPerson(person, 'request'))}
                  </ul>
                )}
              </>
            )}

            {(tab === 'outgoing' || tab === 'blocked') && (
              <>
                <p className="friends__note">
                  {tab === 'outgoing'
                    ? 'Ваши заявки, которые ещё не приняли. Отменить можно в любой момент.'
                    : 'Заблокированные не видят ваш профиль и не могут отправить заявку.'}
                </p>
                {lists[tab].length === 0 ? (
                  <p className="friends__ghost">{EMPTY[tab]}</p>
                ) : (
                  <ul className="friends__grid">
                    {lists[tab].map((person) => renderPerson(person))}
                  </ul>
                )}
              </>
            )}

            {tab === 'search' && (
              <section className="friends__search">
                <form className="friends__search-form" onSubmit={onSearchSubmit} role="search">
                  <span className="friends__search-icon" aria-hidden="true">
                    <Icon name="search" size={16} />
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
                {searching && <p className="friends__ghost">Ищем людей…</p>}

                {results && !searching && results.length === 0 && (
                  <p className="friends__ghost">Никого не нашли. Попробуйте другое имя.</p>
                )}

                {results && results.length > 0 && (
                  <ul className="friends__grid">{results.map((person) => renderPerson(person))}</ul>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}