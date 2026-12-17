import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { TextField } from '../components/TextField';
import { PostCard } from '../components/PostCard';
import { Composer } from '../components/Composer';
import { ImageLightbox } from '../components/ImageLightbox';
import {
  DEFAULT_PROFILE_STYLE,
  deletePost,
  fetchProfile,
  friendsAvailable,
  getCurrentUser,
  removeFriend,
  respondToRequest,
  sendRequest,
  updateProfile,
  uploadAvatar,
  userById,
} from '../logic/socialStub';
import { CARD_ACCENTS, CARD_TEMPLATES } from '../logic/cardTemplates';
import { isApiMode } from '../api/config';
import type { ProfileData, ProfileStyle, SocialUser } from '../logic/socialTypes';
import { plural } from '../lib/format';
import { PASSWORD_MAX, PASSWORD_MIN, analyzePassword } from '../logic/passwordRules';
import './profile.css';

/** Города для селекта: без свободного ввода, чтобы не было «лунных кратеров». */
const CITIES = [
  'Москва', 'Санкт-Петербург', 'Новосибирск', 'Екатеринбург', 'Казань', 'Нижний Новгород',
  'Челябинск', 'Самара', 'Омск', 'Ростов-на-Дону', 'Уфа', 'Краснодар', 'Воронеж', 'Пермь',
  'Волгоград', 'Красноярск', 'Саратов', 'Тюмень', 'Тольятти', 'Ижевск', 'Барнаул',
  'Ульяновск', 'Иркутск', 'Хабаровск', 'Ярославль', 'Владивосток', 'Махачкала', 'Томск',
  'Оренбург', 'Кемерово', 'Новокузнецк', 'Рязань', 'Астрахань', 'Пенза', 'Липецк',
  'Киров', 'Тула', 'Калининград', 'Сочи', 'Севастополь', 'Сургут', 'Вологда',
];

/** Человекочитаемый текст ошибки API для Notice. */
const errorText = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

export function ProfilePage() {
  const { username } = useParams();
  const navigate = useNavigate();
  const current = getCurrentUser();
  // /me открывает свой профиль без username в URL — логика ниже сама подставит «me».
  const handle = username ?? 'me';
  const isOwn = !username || handle === current.username;

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [missing, setMissing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);

  const [form, setForm] = useState({ name: current.name, bio: current.bio, location: current.location });
  const [privacy, setPrivacy] = useState(false);
  const [style, setStyle] = useState<ProfileStyle>(DEFAULT_PROFILE_STYLE);
  const [securityOpen, setSecurityOpen] = useState(false);
  const [coverViewer, setCoverViewer] = useState(false);
  const [twoFA, setTwoFA] = useState(false);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [password, setPassword] = useState({ current: '', next: '', repeat: '' });
  const [passwordResult, setPasswordResult] = useState<{ error?: string; done?: boolean }>({});

  const patchStyle = (update: Partial<ProfileStyle>) =>
    setStyle((previous) => ({ ...previous, ...update }));

  useEffect(() => {
    let alive = true;
    // oxlint-disable-next-line react/set-state-in-effect -- смена username в URL = новый запрос
    setProfile(null);
    setMissing(false);
    setLoadError(null);
    setActionError(null);
    setEditing(false);
    setSaved(false);

    void fetchProfile(handle)
      .then((data) => {
        if (!alive) return;
        if (data) {
          setProfile(data);
          setForm({
            name: data.person.name,
            bio: data.person.bio,
            location: data.person.location,
          });
          setPrivacy(data.settings.isPrivate);
          setStyle(data.settings.style);
        } else {
          setMissing(true);
        }
      })
      .catch((error: unknown) => {
        if (!alive) return;
        setLoadError(errorText(error, 'Не удалось загрузить профиль.'));
      });

    return () => {
      alive = false;
    };
  }, [handle]);

  const reload = async (): Promise<ProfileData | null> => {
    setLoadError(null);
    try {
      const data = await fetchProfile(handle);
      if (data) {
        setProfile(data);
        setMissing(false);
      }
      return data;
    } catch (error) {
      setLoadError(errorText(error, 'Не удалось загрузить профиль.'));
      return null;
    }
  };

  const handleRelation = async (accept: boolean) => {
    if (!profile) return;
    setBusy(true);
    setActionError(null);
    try {
      await respondToRequest(profile.person.id, accept);
      await reload();
    } catch (error) {
      setActionError(errorText(error, 'Не удалось обработать заявку.'));
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = async () => {
    if (!profile) return;
    setBusy(true);
    setActionError(null);
    try {
      await sendRequest(profile.person.id);
      await reload();
    } catch (error) {
      setActionError(errorText(error, 'Не удалось отправить заявку.'));
    } finally {
      setBusy(false);
    }
  };

  /** «В друзьях» в профиле — кнопка: клик удаляет человека из друзей. */
  const handleUnfriend = async () => {
    if (!profile) return;
    setBusy(true);
    setActionError(null);
    try {
      await removeFriend(profile.person.id);
      await reload();
    } catch (error) {
      setActionError(errorText(error, 'Не удалось удалить из друзей.'));
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setActionError(null);
    try {
      await updateProfile({ ...form, isPrivate: privacy, style });
      await reload();
      setEditing(false);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 3200);
    } catch (error) {
      setActionError(errorText(error, 'Не удалось сохранить профиль.'));
    } finally {
      setBusy(false);
    }
  };

  /** Открывая редактор, подтягиваем сохранённые настройки — «Отмена» вернёт их. */
  const toggleEditor = () => {
    if (!profile) return;
    if (!editing) {
      setForm({
        name: profile.person.name,
        bio: profile.person.bio,
        location: profile.person.location,
      });
      setPrivacy(profile.settings.isPrivate);
      setStyle(profile.settings.style);
    }
    setEditing((value) => !value);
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
      setAvatarError(errorText(error, 'Не удалось загрузить аватар.'));
    } finally {
      setAvatarBusy(false);
    }
  };

  /** Своё фото обложки: сразу показываем меню обрезки. */
  const handleCover = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setCoverError('Нужен файл изображения.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setCoverError('Файл больше 6 МБ — выберите поменьше.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setCoverError(null);
      patchStyle({
        coverImage: String(reader.result),
        coverZoom: 1,
        coverShift: 50,
        coverSize: 'regular',
      });
    };
    reader.readAsDataURL(file);
  };

  /** Приватность меняется из «Безопасности» и сохраняется сразу. */
  const savePrivacy = async (next: boolean) => {
    if (!profile || busy) return;
    setPrivacy(next);
    setBusy(true);
    setActionError(null);
    try {
      await updateProfile({
        name: profile.person.name,
        bio: profile.person.bio,
        location: profile.person.location,
        isPrivate: next,
        style: profile.settings.style,
      });
      await reload();
    } catch (error) {
      setActionError(errorText(error, 'Не удалось изменить приватность.'));
    } finally {
      setBusy(false);
    }
  };

  const handlePassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password.next !== password.repeat) {
      setPasswordResult({ error: 'Новый пароль и подтверждение не совпадают.' });
      return;
    }
    const analysis = analyzePassword(password.next);
    if (!analysis.baseValid) {
      setPasswordResult({
        error: `Пароль ${PASSWORD_MIN}–${PASSWORD_MAX} символов: буквы, цифры и спецсимвол.`,
      });
      return;
    }
    if (!password.current) {
      setPasswordResult({ error: 'Введите текущий пароль.' });
      return;
    }
    setPasswordResult({ done: true });
    setPassword({ current: '', next: '', repeat: '' });
  };

  const handleDeletePost = async (postId: string) => {
    setActionError(null);
    try {
      await deletePost(postId);
      await reload();
    } catch (error) {
      setActionError(errorText(error, 'Не удалось удалить запись.'));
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

  // Оформление берём из сохранённых настроек, а в редакторе показываем превью сразу.
  const activeStyle = isOwn && editing ? style : (profile?.settings.style ?? DEFAULT_PROFILE_STYLE);
  const activePrivate = isOwn && editing ? privacy : Boolean(profile?.settings.isPrivate);
  const coverPhoto = activeStyle.coverImage ?? null;
  const coverZoom = activeStyle.coverZoom ?? 1;
  const coverShift = activeStyle.coverShift ?? 50;
  // Обложка — плоская заливка палитры: выбранный акцент, смешанный с бумагой.
  const coverBackground = `color-mix(in srgb, ${activeStyle.accent} 30%, var(--color-paper))`;

  return (
    <AppShell>
      <div className="profile">
        {loadError && !profile && (
          <div className="profile__missing">
            <Icon name="shield" size={28} />
            <h1 className="profile__missing-title">Не удалось открыть профиль</h1>
            <p className="profile__missing-text">{loadError}</p>
            <Button icon="arrow-right" iconSide="left" onClick={() => void reload()}>
              Попробовать снова
            </Button>
          </div>
        )}

        {missing && !loadError && (
          <div className="profile__missing">
            <Icon name="users" size={28} />
            <h1 className="profile__missing-title">Такого профиля нет</h1>
            <p className="profile__missing-text">
              Возможно, человек сменил username. Попробуйте найти его в друзьях.
            </p>
            <Button icon="users" iconSide="left" onClick={() => navigate('/friends')}>
              Перейти к поиску
            </Button>
          </div>
        )}

        {!profile && !missing && !loadError && (
          <p className="profile__ghost">Загружаем профиль…</p>
        )}

        {profile && (
          <>
            <header
              className={
                coverPhoto
                  ? `profile-cover profile-cover--${activeStyle.coverSize} profile-cover--photo`
                  : `profile-cover profile-cover--${activeStyle.coverSize}`
              }
              style={coverPhoto ? undefined : { background: coverBackground }}
            >
              {coverPhoto && (
                <>
                  <button
                    type="button"
                    className="profile-cover__photo-button"
                    onClick={() => setCoverViewer(true)}
                    aria-label="Открыть обложку в полном размере"
                  >
                    <img
                      className="profile-cover__photo"
                      src={coverPhoto}
                      alt=""
                      style={{
                        objectPosition: `50% ${coverShift}%`,
                        transform: `scale(${coverZoom})`,
                      }}
                    />
                  </button>
                  <span className="profile-cover__scrim" aria-hidden="true" />
                </>
              )}
              {activeStyle.planet !== 'none' && !coverPhoto && (
                <div
                  className={`profile-cover__planet profile-cover__planet--${activeStyle.planet}`}
                  aria-hidden="true"
                />
              )}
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

              {!profile.locked && activeStyle.showStats && (
                <ul className="profile-cover__stats">
                  <li>
                    <strong>{profile.stats.posts}</strong>
                    <span>{plural(profile.stats.posts, 'пост', 'поста', 'постов')}</span>
                  </li>
                  <li>
                    <strong>{profile.stats.friends}</strong>
                    <span>{plural(profile.stats.friends, 'друг', 'друга', 'друзей')}</span>
                  </li>
                  <li>
                    <strong>{profile.stats.likes}</strong>
                    <span>{plural(profile.stats.likes, 'лайк', 'лайка', 'лайков')}</span>
                  </li>
                </ul>
              )}
              {profile.locked && (
                <p className="profile-cover__locked-note">
                  <Icon name="lock" size={13} />
                  Посты и друзья скрыты настройками приватности
                </p>
              )}
              <div className="profile-cover__actions">
                {isOwn && (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon="user"
                    iconSide="left"
                    onClick={toggleEditor}
                  >
                    {editing ? 'Свернуть' : 'Редактировать профиль'}
                  </Button>
                )}
                {isOwn && !isApiMode && (
                  <Button
                    variant="quiet"
                    size="sm"
                    icon="lock"
                    iconSide="left"
                    onClick={() => {
                      setSecurityOpen(true);
                      setPasswordResult({});
                    }}
                  >
                    Безопасность
                  </Button>
                )}
                {isOwn && !isApiMode && activePrivate && (
                  <span className="profile-cover__privacy">
                    <Icon name="lock" size={13} /> закрытый профиль
                  </span>
                )}

                {friendsAvailable && !isOwn && profile.person.relation === 'friend' && (
                  <button
                    type="button"
                    className="profile-cover__status profile-cover__status--button"
                    onClick={() => void handleUnfriend()}
                    disabled={busy}
                    title="Нажмите, чтобы удалить из друзей"
                  >
                    <Icon name="check" size={15} /> В друзьях
                  </button>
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
                {isOwn && (
                  <Link className="profile-cover__cards" to="/cards">
                    <Icon name="cards" size={15} />
                    Карточка
                  </Link>
                )}
              </div>
            </header>

            {saved && (
              <Notice tone="success">Профиль обновлён. Изменения видны в ленте.</Notice>
            )}

            {actionError && (
              <Notice tone="danger" icon="shield" title="Не получилось">
                {actionError}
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
                      JPEG, PNG или WebP до 5 МБ; другие форматы конвертируются автоматически.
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
                    <label className="profile-edit__select-field" htmlFor="profile-city">
                      <span className="profile-edit__label">Город</span>
                      <select
                        id="profile-city"
                        className="profile-edit__select"
                        value={form.location}
                        onChange={(event) => setForm({ ...form, location: event.target.value })}
                      >
                        <option value="">Не указан</option>
                        {CITIES.map((city) => (
                          <option key={city} value={city}>{city}</option>
                        ))}
                      </select>
                    </label>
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

                {!isApiMode && (
                  <p className="profile-edit__hint">
                    Закрытый профиль, пароль и двухфакторная защита — в разделе «Безопасность»
                    рядом с кнопкой редактирования.
                  </p>
                )}

                {!isApiMode && (
                <section className="profile-edit__section">
                  <h3 className="profile-edit__subtitle">Оформление обложки</h3>

                  <div className="profile-edit__field">
                    <span className="profile-edit__label">Источник</span>
                    <div className="profile-edit__chips">
                      <button
                        type="button"
                        className={
                          coverPhoto
                            ? 'profile-edit__chip'
                            : 'profile-edit__chip profile-edit__chip--active'
                        }
                        onClick={() => patchStyle({ coverImage: null })}
                        aria-pressed={!coverPhoto}
                      >
                        Шаблон
                      </button>
                      <label
                        className={
                          coverPhoto
                            ? 'profile-edit__chip profile-edit__chip--active profile-edit__chip--file'
                            : 'profile-edit__chip profile-edit__chip--file'
                        }
                      >
                        <input
                          className="visually-hidden"
                          type="file"
                          accept="image/*"
                          onChange={handleCover}
                        />
                        Своё фото
                      </label>
                    </div>
                    {coverError && <span className="profile-edit__avatar-error">{coverError}</span>}
                  </div>

                  {coverPhoto && (
                    <div className="profile-crop">
                      <div className="profile-crop__frame">
                        <img
                          src={coverPhoto}
                          alt=""
                          style={{
                            objectPosition: `50% ${coverShift}%`,
                            transform: `scale(${coverZoom})`,
                          }}
                        />
                      </div>
                      <div className="profile-crop__controls">
                        <label className="profile-crop__field">
                          <span>Приближение · {Math.round(coverZoom * 100)}%</span>
                          <input
                            type="range"
                            min={100}
                            max={250}
                            step={5}
                            value={Math.round(coverZoom * 100)}
                            onChange={(event) =>
                              patchStyle({ coverZoom: Number(event.target.value) / 100 })
                            }
                          />
                        </label>
                        <label className="profile-crop__field">
                          <span>Сдвиг по вертикали · {coverShift}%</span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={coverShift}
                            onChange={(event) => patchStyle({ coverShift: Number(event.target.value) })}
                          />
                        </label>
                        <p className="profile-edit__hint">
                          Фото любого размера встанет по центру обложки — подгоните кадр
                          ползунками.
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="profile-edit__field">
                    <span className="profile-edit__label">Шаблон</span>
                    <div className="profile-edit__swatches">
                      {CARD_TEMPLATES.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={
                            style.templateId === item.id
                              ? 'profile-edit__swatch profile-edit__swatch--active'
                              : 'profile-edit__swatch'
                          }
                          style={{
                            background: item.colors[1],
                          }}
                          onClick={() => patchStyle({ templateId: item.id })}
                          aria-label={`Обложка «${item.name}»`}
                          aria-pressed={style.templateId === item.id}
                          title={item.hint}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="profile-edit__field">
                    <span className="profile-edit__label">Акцент</span>
                    <div className="profile-edit__accents">
                      {CARD_ACCENTS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          className={
                            style.accent === color
                              ? 'profile-edit__accent profile-edit__accent--active'
                              : 'profile-edit__accent'
                          }
                          style={{ background: color }}
                          onClick={() => patchStyle({ accent: color })}
                          aria-label={`Акцент ${color}`}
                          aria-pressed={style.accent === color}
                        />
                      ))}
                      <label className="profile-edit__color" title="Свой цвет акцента">
                        <input
                          type="color"
                          value={style.accent}
                          onChange={(event) => patchStyle({ accent: event.target.value })}
                          aria-label="Свой цвет акцента"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="profile-edit__row">
                    <div className="profile-edit__field">
                      <span className="profile-edit__label">Планета</span>
                      <div className="profile-edit__chips">
                        {(['left', 'right', 'none'] as const).map((planet) => (
                          <button
                            key={planet}
                            type="button"
                            className={
                              style.planet === planet
                                ? 'profile-edit__chip profile-edit__chip--active'
                                : 'profile-edit__chip'
                            }
                            onClick={() => patchStyle({ planet })}
                            aria-pressed={style.planet === planet}
                          >
                            {planet === 'left' ? 'Слева' : planet === 'right' ? 'Справа' : 'Нет'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="profile-edit__field">
                      <span className="profile-edit__label">Высота обложки</span>
                      <div className="profile-edit__chips">
                        {(['compact', 'regular', 'tall'] as const).map((size) => (
                          <button
                            key={size}
                            type="button"
                            className={
                              style.coverSize === size && !coverPhoto
                                ? 'profile-edit__chip'
                                : style.coverSize === size
                                  ? 'profile-edit__chip profile-edit__chip--active'
                                  : 'profile-edit__chip'
                            }
                            onClick={() => patchStyle({ coverSize: size })}
                            aria-pressed={style.coverSize === size}
                          >
                            {size === 'compact' ? 'Компакт' : size === 'regular' ? 'Обычная' : 'Высокая'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="profile-edit__chips">
                    <button
                      type="button"
                      className={
                        style.showStats
                          ? 'profile-edit__chip profile-edit__chip--active'
                          : 'profile-edit__chip'
                      }
                      onClick={() => patchStyle({ showStats: !style.showStats })}
                      aria-pressed={style.showStats}
                    >
                      Показывать статистику
                    </button>
                  </div>
                </section>
                )}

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

            {profile.locked ? (
              <section className="profile__locked">
                <span className="profile__locked-icon" aria-hidden="true">
                  <Icon name="lock" size={22} />
                </span>
                <h2 className="profile__locked-title">Профиль закрыт</h2>
                <p className="profile__locked-text">
                  Посты, друзья и статистика доступны только друзьям. Отправьте заявку —
                  после подтверждения всё откроется.
                </p>
                {friendsAvailable && profile.person.relation === 'none' && (
                  <Button
                    size="sm"
                    icon="plus"
                    iconSide="left"
                    onClick={() => void handleAdd()}
                    disabled={busy}
                  >
                    Добавить в друзья
                  </Button>
                )}
                {friendsAvailable && profile.person.relation === 'outgoing' && (
                  <span className="profile-cover__status">Заявка отправлена</span>
                )}
              </section>
            ) : (
              <div className="profile__body">
              <section className="profile__posts">
                {isOwn && (
                  <Composer
                    onPublished={(post) =>
                      setProfile((data) =>
                        data
                          ? {
                              ...data,
                              posts: [post, ...data.posts],
                              stats: { ...data.stats, posts: data.stats.posts + 1 },
                            }
                          : data,
                      )
                    }
                  />
                )}
                <div className="profile__section-head">
                  <h2 className="profile__section-title">Посты</h2>
                </div>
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
                    <li className="profile__ghost">Пока никого.</li>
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
            )}
          </>
        )}

        {!isApiMode && securityOpen && isOwn && (
          <div
            className="security"
            role="dialog"
            aria-modal="true"
            aria-labelledby="security-title"
          >
            <button
              type="button"
              className="security__backdrop"
              aria-label="Закрыть безопасность"
              onClick={() => setSecurityOpen(false)}
            />
            <div className="security__panel">
              <header className="security__head">
                <div>
                  <h2 className="security__title" id="security-title">Безопасность</h2>
                  <p className="security__sub">Доступ к профилю и защита входа</p>
                </div>
                <button
                  type="button"
                  className="security__close"
                  onClick={() => setSecurityOpen(false)}
                  aria-label="Закрыть"
                >
                  <Icon name="close" size={16} />
                </button>
              </header>

              <section className="security__section">
                <button
                  type="button"
                  role="switch"
                  aria-checked={privacy}
                  className={
                    privacy
                      ? 'profile-edit__switch-row profile-edit__switch-row--on'
                      : 'profile-edit__switch-row'
                  }
                  onClick={() => void savePrivacy(!privacy)}
                  disabled={busy}
                >
                  <span className="profile-edit__switch" aria-hidden="true">
                    <span className="profile-edit__switch-knob" />
                  </span>
                  <span className="profile-edit__switch-copy">
                    <span className="profile-edit__switch-title">Закрытый профиль</span>
                    <span className="profile-edit__switch-hint">
                      Посты, друзья и статистика видны только друзьям. Новые люди увидят
                      заглушку и смогут отправить заявку.
                    </span>
                  </span>
                </button>
              </section>

              <section className="security__section">
                <button
                  type="button"
                  role="switch"
                  aria-checked={twoFA}
                  className={
                    twoFA
                      ? 'profile-edit__switch-row profile-edit__switch-row--on'
                      : 'profile-edit__switch-row'
                  }
                  onClick={() => setTwoFA((value) => !value)}
                >
                  <span className="profile-edit__switch" aria-hidden="true">
                    <span className="profile-edit__switch-knob" />
                  </span>
                  <span className="profile-edit__switch-copy">
                    <span className="profile-edit__switch-title">Двухфакторная защита</span>
                    <span className="profile-edit__switch-hint">
                      Код из приложения при каждом входе с нового устройства.
                    </span>
                  </span>
                </button>
                <p className="security__hint">
                  Переключатель запоминается в этом браузере. Двухфакторная защита не
                  входит в текущий набор функций.
                </p>
              </section>

              <form className="security__form" onSubmit={handlePassword}>
                <h3 className="security__form-title">Смена пароля</h3>
                <TextField
                  label="Текущий пароль"
                  type="password"
                  value={password.current}
                  onChange={(event) => setPassword({ ...password, current: event.target.value })}
                  autoComplete="current-password"
                  revealable
                />
                <TextField
                  label="Новый пароль"
                  type="password"
                  value={password.next}
                  onChange={(event) => setPassword({ ...password, next: event.target.value })}
                  autoComplete="new-password"
                  hint={`${PASSWORD_MIN}–${PASSWORD_MAX} символа, буквы, цифры и спецсимвол.`}
                  revealable
                />
                <TextField
                  label="Повторите новый пароль"
                  type="password"
                  value={password.repeat}
                  onChange={(event) => setPassword({ ...password, repeat: event.target.value })}
                  autoComplete="new-password"
                  error={
                    password.repeat && password.next !== password.repeat
                      ? 'Пароли не совпадают.'
                      : null
                  }
                  revealable
                />
                {passwordResult.error && (
                  <p className="security__error" role="alert">{passwordResult.error}</p>
                )}
                {passwordResult.done && (
                  <p className="security__done" role="status">
                    Пароль обновлён. Войдите снова с новым паролем.
                  </p>
                )}
                <Button type="submit" size="sm" disabled={busy}>
                  Сменить пароль
                </Button>
              </form>
            </div>
          </div>
        )}

        {coverViewer && coverPhoto && (
          <ImageLightbox
            src={coverPhoto}
            alt={`Обложка ${profile?.person.name ?? 'профиля'}`}
            onClose={() => setCoverViewer(false)}
          />
        )}
      </div>
    </AppShell>
  );
}
