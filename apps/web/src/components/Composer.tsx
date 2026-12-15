import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { Icon } from './Icon';
import { Notice } from './Notice';
import {
  createPost,
  fetchFriends,
  getCurrentUser,
} from '../logic/socialStub';
import type { Post, SocialUser } from '../logic/socialTypes';
import './composer.css';

const POST_LIMIT = 600;
const PHOTO_LIMIT = 3 * 1024 * 1024;

interface ComposerProps {
  /** Новая запись уже создана — родитель кладёт её в свой список. */
  onPublished: (post: Post) => void;
}

/**
 * Новая запись: просто текст или текст с одним фото.
 * Живёт в профиле — в ленте оставлено место самим постам.
 */
export function Composer({ onPublished }: ComposerProps) {
  const current = getCurrentUser();
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [mentionsOpen, setMentionsOpen] = useState(false);
  const [crew, setCrew] = useState<SocialUser[] | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let alive = true;
    void fetchFriends().then((data) => {
      if (alive) setCrew(data.friends);
    });
    return () => {
      alive = false;
    };
  }, []);

  const handlePhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setPhotoError('Можно приложить только изображение.');
      return;
    }
    if (file.size > PHOTO_LIMIT) {
      setPhotoError('Фото больше 3 МБ — выберите файл поменьше.');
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
      onPublished(post);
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

  /** Отметка человека: дописываем @username в текст записи. */
  const insertMention = (username: string) => {
    setText((previous) => {
      const spacer = previous && !previous.endsWith(' ') ? ' ' : '';
      return `${previous}${spacer}@${username} `;
    });
    setMentionsOpen(false);
    inputRef.current?.focus();
  };

  return (
    <form className="composer" onSubmit={handlePublish}>
      <div className="composer__top">
        <Avatar user={current} size={40} />
        <textarea
          ref={inputRef}
          className="composer__input"
          value={text}
          onChange={(event) => setText(event.target.value.slice(0, POST_LIMIT))}
          placeholder={`Что нового, ${current.name.split(' ')[0]}? Текст или фото — карточка не обязательна.`}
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

      {photoError && <p className="composer__error" role="alert">{photoError}</p>}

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

        <div className="composer__mention">
          <button
            type="button"
            className="composer__attach"
            onClick={() => setMentionsOpen((value) => !value)}
            aria-expanded={mentionsOpen}
            aria-haspopup="listbox"
          >
            <Icon name="at" size={17} />
            <span>Отметить</span>
          </button>

          {mentionsOpen && (
            <div className="composer__mention-pop" role="listbox" aria-label="Кого отметить">
              {!crew ? (
                <p className="composer__mention-empty">Загружаем экипаж…</p>
              ) : crew.length === 0 ? (
                <p className="composer__mention-empty">В экипаже пока никого.</p>
              ) : (
                crew.slice(0, 6).map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    role="option"
                    aria-selected={false}
                    className="composer__mention-item"
                    onClick={() => insertMention(person.username)}
                  >
                    <Avatar user={person} size={24} />
                    <span className="composer__mention-name">{person.name}</span>
                    <span className="composer__mention-user">@{person.username}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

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

      {publishError && (
        <Notice tone="danger" icon="shield" title="Не получилось">
          {publishError}
        </Notice>
      )}
    </form>
  );
}
