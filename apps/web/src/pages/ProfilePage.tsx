import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { TextField } from '../components/TextField';
import { PostCard } from '../components/PostCard';
import {
  deletePost,
  fetchProfile,
  friendsAvailable,
  getCurrentUser,
  resendConfirmationEmail,
  respondToRequest,
  sendRequest,
  updateProfile,
  uploadAvatar,
  userById,
} from '../logic/socialStub';
import { isApiMode } from '../api/config';
import type { ProfileData, SocialUser } from '../logic/socialTypes';
import { plural } from '../lib/format';
import './profile.css';

export function ProfilePage() {
  const { username } = useParams();
  const navigate = useNavigate();
  const current = getCurrentUser();
  const handle = username ?? current.username;
  const isOwn = handle === current.username;

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [missing, setMissing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);

  const [form, setForm] = useState({ name: current.name, bio: current.bio, location: current.location });

  useEffect(() => {
    let alive = true;
    // oxlint-disable-next-line react/set-state-in-effect -- смена username в URL = новый запрос
    setProfile(null);
    setMissing(false);
    setEditing(false);
    setSaved(false);

    void fetchProfile(handle).then((data) => {
      if (!alive) return;
      if (data) {
        setProfile(data);
        setForm({
          name: data.person.name,
          bio: data.person.bio,
          location: data.person.location,
        });
      } else {
        setMissing(true);
      }
    });

    return () => {
      alive = false;
    };
  }, [handle]);

  const reload = async () => {
    const data = await fetchProfile(handle);
    if (data) setProfile(data);
  };

  const handleRelation = async (accept: boolean) => {
    if (!profile) return;
    setBusy(true);
    try {
      await respondToRequest(profile.person.id, accept);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = async () => {
    if (!profile) return;
    setBusy(true);
    try {
      await sendRequest(profile.person.id);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setSaveError(null);
    try {
      await updateProfile(form);
      await reload();
      setEditing(false);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 3200);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Не удалось сохранить профиль.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (confirmBusy) return;
    setConfirmBusy(true);
    setSaveError(null);
    try {
      setConfirmMessage(await resendConfirmationEmail());
      await reload();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Не удалось отправить письмо.');
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || avatarBusy) return;

    if (!file.type.startsWith('image/')) {
      setAvatarError('Нужен файл изображения.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAvatarError('Файл больше 5 МБ.');
      return;
    }

    setAvatarError(null);
    setAvatarBusy(true);
    try {
      await uploadAvatar(file);
      await reload();
    } catch (error) {
      setAvatarError(error instanceof Error ? error.message : 'Не удалось загрузить аватар.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await deletePost(postId);
      await reload();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Не удалось удалить пост.');
    }
  };

  const people: Record<string, SocialUser> = {};
  if (profile) {
    people[profile.person.id] = profile.person;
    profile.posts.forEach((post) => {
      post.comments.forEach((comment) => {
        const author = userById(comment.authorId);
        if (author) people[author.id] = author;
      });
    });
    people[current.id] = current;
  }

  return (
    <AppShell>
      <div className="profile">
        {missing && (
          <div className="profile__missing">
            <Icon name="users" size={28} />
            <h1 className="profile__missing-title">Такого профиля нет</h1>
            <p className="profile__missing-text">
              Возможно, ссылка устарела. Откройте профиль автора из ленты.
            </p>
            <Button icon="feed" iconSide="left" onClick={() => navigate('/feed')}>
              Вернуться в ленту
            </Button>
          </div>
        )}

        {!profile && !missing && <p className="profile__ghost">Загружаем профиль…</p>}

        {profile && (
          <>
            <header className={`profile-cover profile-cover--${profile.person.tint}`}>
              <div className="profile-cover__orbit" aria-hidden="true" />
              <div className="profile-cover__head">
                <Avatar user={profile.person} size={88} className="profile-cover__avatar" />
                <div className="profile-cover__meta">
                  <h1 className="profile-cover__name">{profile.person.name}</h1>
                  <p className="profile-cover__handle">
                    @{profile.person.username}
                    {profile.person.location && (
                      <>
                        <span className="profile-cover__dot" aria-hidden="true">·</span>
                        {profile.person.location}
                      </>
                    )}
                  </p>
                </div>
              </div>

              <p className="profile-cover__bio">{profile.person.bio}</p>

              <ul className="profile-cover__stats">
                <li>
                  <strong>{profile.stats.posts}</strong>
                  <span>{plural(profile.stats.posts, 'пост', 'поста', 'постов')}</span>
                </li>
                {!isApiMode && (
                  <>
                    <li>
                      <strong>{profile.stats.friends}</strong>
                      <span>{plural(profile.stats.friends, 'друг', 'друга', 'друзей')}</span>
                    </li>
                    <li>
                      <strong>{profile.stats.likes}</strong>
                      <span>{plural(profile.stats.likes, 'лайк', 'лайка', 'лайков')}</span>
                    </li>
                  </>
                )}
              </ul>

              <div className="profile-cover__actions">
                {isOwn && (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon="user"
                    iconSide="left"
                    onClick={() => setEditing((value) => !value)}
                  >
                    {editing ? 'Свернуть' : 'Редактировать профиль'}
                  </Button>
                )}

                {friendsAvailable && !isOwn && profile.person.relation === 'friend' && (
                  <span className="profile-cover__status">
                    <Icon name="check" size={15} /> В друзьях
                  </span>
                )}
                {friendsAvailable && !isOwn && profile.person.relation === 'incoming' && (
                  <>
                    <Button size="sm" onClick={() => void handleRelation(true)} disabled={busy}>
                      Принять заявку
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleRelation(false)}
                      disabled={busy}
                    >
                      Отклонить
                    </Button>
                  </>
                )}
                {friendsAvailable && !isOwn && profile.person.relation === 'outgoing' && (
                  <span className="profile-cover__status">Заявка отправлена</span>
                )}
                {friendsAvailable && !isOwn && profile.person.relation === 'none' && (
                  <Button size="sm" icon="plus" iconSide="left" onClick={() => void handleAdd()} disabled={busy}>
                    Добавить в друзья
                  </Button>
                )}
                <Link className="profile-cover__cards" to="/cards">
                  <Icon name="cards" size={15} />
                  Карточка
                </Link>
              </div>
            </header>

            {saved && (
              <Notice tone="success">Профиль обновлён. Изменения видны в ленте.</Notice>
            )}

            {saveError && (
              <Notice tone="danger" icon="shield" title="Не удалось выполнить действие">
                {saveError}
              </Notice>
            )}

            {confirmMessage && (
              <Notice tone="success" icon="mail" title="Письмо отправлено">
                {confirmMessage}
              </Notice>
            )}

            {isOwn && isApiMode && profile.person.emailConfirmed === false && (
              <Notice
                tone="info"
                icon="mail"
                title="Почта не подтверждена"
                action={
                  <Button
                    variant="link"
                    onClick={() => void handleResendConfirmation()}
                    disabled={confirmBusy}
                  >
                    {confirmBusy ? 'Отправляем…' : 'Отправить письмо ещё раз →'}
                  </Button>
                }
              >
                Вход это не блокирует. Подтвердите почту по ссылке из письма — статус
                обновится после перехода по ссылке.
              </Notice>
            )}

            {editing && isOwn && (
              <form className="profile-edit" onSubmit={handleSave}>
                <h2 className="profile-edit__title">Редактирование профиля</h2>

                <div className="profile-edit__avatar">
                  <Avatar user={profile.person} size={64} />
                  <div className="profile-edit__avatar-meta">
                    <label className="profile-edit__attach">
                      <input
                        className="visually-hidden"
                        type="file"
                        accept="image/*"
                        onChange={handleAvatar}
                      />
                      <Icon name="image" size={15} />
                      {avatarBusy ? 'Загружаем…' : 'Заменить аватар'}
                    </label>
                    <span className="profile-edit__avatar-hint">
                      {isApiMode
                        ? 'JPEG, PNG или WebP до 5 МБ. Другие форматы конвертируются автоматически.'
                        : 'Демо: фото живёт до перезагрузки вкладки.'}
                    </span>
                    {avatarError && <span className="profile-edit__avatar-error">{avatarError}</span>}
                  </div>
                </div>

                <div className="profile-edit__row">
                  <TextField
                    label="Имя"
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                    maxLength={100}
                    required
                  />
                  {!isApiMode && (
                    <TextField
                      label="Город"
                      value={form.location}
                      onChange={(event) => setForm({ ...form, location: event.target.value })}
                      maxLength={40}
                    />
                  )}
                </div>

                <label className="profile-edit__label" htmlFor="profile-bio">
                  О себе
                  <span className="profile-edit__count">{form.bio.length} / 500</span>
                </label>
                <textarea
                  id="profile-bio"
                  className="profile-edit__bio"
                  value={form.bio}
                  onChange={(event) => setForm({ ...form, bio: event.target.value.slice(0, 500) })}
                  rows={3}
                  maxLength={500}
                  placeholder="Пара строк о себе"
                />

                <div className="profile-edit__actions">
                  <Button type="submit" size="sm" loading={busy}>
                    Сохранить
                  </Button>
                  <Button
                    type="button"
                    variant="quiet"
                    size="sm"
                    onClick={() => setEditing(false)}
                  >
                    Отмена
                  </Button>
                </div>
              </form>
            )}

            <div className="profile__body">
              <section className="profile__posts">
                <h2 className="profile__section-title">Посты</h2>
                {profile.posts.length === 0 ? (
                  <p className="profile__ghost">
                    {isOwn ? 'Вы ещё ничего не публиковали.' : 'Постов пока нет.'}
                  </p>
                ) : (
                  <ul className="profile__list">
                    {profile.posts.map((post) => (
                      <li key={post.id}>
                        <PostCard
                          post={post}
                          author={profile.person}
                          people={people}
                          onDelete={
                            isOwn && post.authorId === current.id
                              ? () => void handleDeletePost(post.id)
                              : undefined
                          }
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <aside className="profile__friends">
                <h2 className="profile__section-title">
                  {isOwn ? 'Мой экипаж' : 'Друзья'}
                </h2>
                <ul className="profile__friend-list">
                  {profile.friends.map((friend) => (
                    <li key={friend.id}>
                      <Link className="profile-friend" to={`/profile/${friend.username}`}>
                        <Avatar user={friend} size={34} />
                        <span className="profile-friend__meta">
                          <span className="profile-friend__name">{friend.name}</span>
                          <span className="profile-friend__sub">@{friend.username}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                  {profile.friends.length === 0 && (
                    <li className="profile__ghost">
                      {friendsAvailable
                        ? 'Пока никого.'
                        : 'В API ещё нет друзей — модуль появится позже.'}
                    </li>
                  )}
                </ul>
                {friendsAvailable && (
                  <Link className="profile__friends-link" to="/friends">
                    Все друзья и заявки
                    <Icon name="arrow-right" size={15} />
                  </Link>
                )}
              </aside>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
