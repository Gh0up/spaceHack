import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { TextField } from '../components/TextField';
import { isApiMode } from '../api/config';
import type { CardOut } from '../api/types';
import {
  createPost,
  createSavedCard,
  deleteSavedCard,
  fetchCards,
  getCurrentUser,
} from '../logic/socialStub';
import {
  CARD_ACCENTS,
  CARD_TEMPLATES,
  defaultDesign,
  randomDesign,
  type CardDesign,
  type CardFormat,
  type CardLayout,
  type PlanetPlacement,
  type PhotoMode,
} from '../logic/cardTemplates';
import { cardFormatLabel, drawCard } from '../logic/cardImage';
import { formatRelative } from '../lib/format';
import type { Post } from '../logic/socialTypes';
import './card-studio.css';

const PHOTO_LIMIT = 12 * 1024 * 1024;
const DEFAULT_QUOTE = 'Собираем обломки орбиты в одну ленту.';

const FORMATS: { key: CardFormat; label: string; shape: string }[] = [
  { key: 'portrait', label: '4:5', shape: 'portrait' },
  { key: 'square', label: '1:1', shape: 'square' },
  { key: 'story', label: '9:16', shape: 'story' },
];

const LAYOUTS: { key: CardLayout; label: string; hint: string }[] = [
  { key: 'classic', label: 'Классика', hint: 'текст снизу слева' },
  { key: 'top', label: 'Сверху', hint: 'текст под логотипом' },
  { key: 'center', label: 'По центру', hint: 'симметричная композиция' },
  { key: 'split', label: 'Афиша', hint: 'имя сверху, подпись снизу' },
];

const PLANETS: { key: PlanetPlacement; label: string }[] = [
  { key: 'left', label: 'Слева' },
  { key: 'right', label: 'Справа' },
  { key: 'none', label: 'Нет' },
];

const PHOTO_MODES: { key: PhotoMode; label: string; hint: string }[] = [
  { key: 'cover', label: 'На всю карточку', hint: 'кадр как фон, текст поверх затемнения' },
  { key: 'frame', label: 'В рамке', hint: 'наклонный снимок в углу' },
  { key: 'off', label: 'Без кадра', hint: 'только космическая сцена шаблона' },
];

type GroupId = 'style' | 'photo' | 'text' | 'details';

function RangeField({
  label,
  value,
  min,
  max,
  step = 1,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  // Заполненная часть трека считается от значения: ползунок не «догоняет» его.
  const share = max === min ? 0 : Math.min(1, Math.max(0, (value - min) / (max - min)));

  return (
    <label className={disabled ? 'studio__range studio__range--disabled' : 'studio__range'}>
      <span className="studio__range-head">
        <span>{label}</span>
        <span className="studio__range-value">{value}</span>
      </span>
      <span className="studio__range-track">
        <span
          className="studio__range-fill"
          style={{ width: `${Math.round(share * 100)}%` }}
          aria-hidden="true"
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      </span>
    </label>
  );
}

/** Свёрнутый подпункт: заголовок с короткой выжимкой, содержимое — по клику. */
function StudioGroup({
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  title: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section className={open ? 'studio__group studio__group--open' : 'studio__group'}>
      <button
        type="button"
        className="studio__group-head"
        aria-expanded={open}
        onClick={onToggle}
      >
        <span className="studio__group-copy">
          <span className="studio__legend">{title}</span>
          <span className="studio__group-summary">{summary}</span>
        </span>
        <span className="studio__group-chevron" aria-hidden="true">
          <Icon name="arrow-right" size={15} />
        </span>
      </button>
      {open && <div className="studio__group-body">{children}</div>}
    </section>
  );
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('read-failed'));
    reader.readAsDataURL(blob);
  });
}

export function CardStudioPage() {
  const current = getCurrentUser();
  const navigate = useNavigate();

  const [design, setDesign] = useState<CardDesign>(() => defaultDesign(CARD_TEMPLATES[0]));
  const [name, setName] = useState(current.name);
  const [quote, setQuote] = useState(DEFAULT_QUOTE);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [savingCard, setSavingCard] = useState(false);
  const [savedCards, setSavedCards] = useState<CardOut[]>([]);
  const [cardError, setCardError] = useState<string | null>(null);
  const [cardNotice, setCardNotice] = useState<string | null>(null);
  const [published, setPublished] = useState<Post | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [flash, setFlash] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<GroupId, boolean>>({
    style: true,
    photo: false,
    text: false,
    details: false,
  });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  /** Файл выбран кнопкой «Своё фото» — после загрузки сделаем его фоном. */
  const coverAfterLoad = useRef(false);

  const patch = (update: Partial<CardDesign>) => {
    setDesign((previous) => ({ ...previous, ...update }));
    setPublished(null);
  };

  const clamp = (value: number, min: number, max: number) =>
    Math.min(max, Math.max(min, value));

  /** Тянем текстовый блок прямо на превью — как маркер в редакторах. */
  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      px: event.clientX,
      py: event.clientY,
      x: design.textX,
      y: design.textY,
    };
    setDragging(true);
  };

  const moveDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = dragRef.current;
    if (!start) return;
    const rect = event.currentTarget.getBoundingClientRect();
    patch({
      textX: clamp(start.x + (event.clientX - start.px) / rect.width, -0.24, 0.24),
      textY: clamp(start.y + (event.clientY - start.py) / rect.height, -0.3, 0.18),
    });
  };

  const endDrag = () => {
    dragRef.current = null;
    setDragging(false);
  };

  const toggleGroup = (id: GroupId) =>
    setOpenGroups((previous) => ({ ...previous, [id]: !previous[id] }));

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawCard(canvas, { design, name, quote, photo });
  }, [design, name, quote, photo]);

  useEffect(() => {
    // Перерисовка в кадре анимации: ползунок и карточка не расходятся.
    const frame = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(frame);
  }, [draw, fontsReady]);

  useEffect(() => {
    let alive = true;
    void document.fonts.ready.then(() => {
      if (alive) setFontsReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const loadPhoto = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setPhotoError('Нужен файл изображения.');
      return;
    }
    if (file.size > PHOTO_LIMIT) {
      setPhotoError('Файл больше 12 МБ.');
      return;
    }

    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      setPhotoError(null);
      setPhotoUrl((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return url;
      });
      setPhoto(image);
      // Выбрал фото — значит хочет его на карточке: сразу фон.
      // Рамку можно включить отдельным чипом, если действительно нужна.
      setDesign((previous) => ({ ...previous, photoMode: 'cover' }));
      coverAfterLoad.current = false;
      setPublished(null);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      coverAfterLoad.current = false;
      setPhotoError('Не удалось прочитать изображение.');
    };
    image.src = url;
  };

  const handlePhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) loadPhoto(file);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (file) loadPhoto(file);
  };

  const removePhoto = () => {
    setPhotoUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
    setPhoto(null);
    setPublished(null);
  };

  useEffect(() => () => {
    setPhotoUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
  }, []);

  const chooseTemplate = (id: string) => {
    const template = CARD_TEMPLATES.find((item) => item.id === id) ?? CARD_TEMPLATES[0];
    patch({ template, accent: template.accent, planet: template.planet });
  };

  /** Быстрый второй вариант: новые шаблон и раскладка, данные остаются. */
  const another = () => {
    setDesign((previous) => randomDesign(previous));
    setFlash((value) => value + 1);
    setPublished(null);
  };

  const reset = () => {
    setDesign(defaultDesign(CARD_TEMPLATES[0]));
    setName(current.name);
    setQuote(DEFAULT_QUOTE);
    removePhoto();
    setPublished(null);
    setFlash((value) => value + 1);
  };

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas || downloading) return;

    setDownloading(true);
    canvas.toBlob((blob) => {
      setDownloading(false);
      if (!blob) return;

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `spacehack-${current.username || 'card'}.png`;
      link.click();
      URL.revokeObjectURL(url);
    }, 'image/png');
  };

  /** Публикация: та же картинка уходит в пост — в ленте и на странице профиля. */
  const publish = () => {
    const canvas = canvasRef.current;
    if (!canvas || publishing) return;

    setPublishing(true);
    setPublishError(null);
    canvas.toBlob((blob) => {
      void (async () => {
        if (!blob) {
          setPublishError('Не удалось собрать карточку. Попробуйте ещё раз.');
          setPublishing(false);
          return;
        }

        try {
          const image = await blobToDataUrl(blob);
          const post = await createPost({ text: quote.trim() || DEFAULT_QUOTE, image });
          setPublished(post);
        } catch {
          setPublishError(
            isApiMode
              ? 'Сервер не принял карточку. Проверьте соединение и попробуйте снова.'
              : 'Не получилось выложить карточку. Попробуйте ещё раз.',
          );
        } finally {
          setPublishing(false);
        }
      })();
    }, 'image/jpeg', 0.92);
  };

  useEffect(() => {
    if (!isApiMode) return;
    let alive = true;
    void fetchCards()
      .then((cards) => {
        if (alive) setSavedCards(cards);
      })
      .catch(() => {
        // галерея не критична для работы студии
      });
    return () => {
      alive = false;
    };
  }, []);

  const backendTemplate = (): 'cosmic' | 'retro' | 'minimal' => {
    const id = design.template.id;
    if (id === 'dawn') return 'retro';
    if (id === 'plain' || id === 'reef') return 'minimal';
    return 'cosmic';
  };

  const saveToCards = async () => {
    if (!isApiMode || savingCard) return;
    setSavingCard(true);
    setCardError(null);
    setCardNotice(null);
    try {
      const card = await createSavedCard({
        title: name.trim() || current.name,
        subtitle: quote.trim() || undefined,
        template: backendTemplate(),
      });
      if (card) {
        setSavedCards((list) => [card, ...list]);
        setCardNotice('Карточка сохранена в API и появилась в «Моих карточках».');
      }
    } catch (error) {
      setCardError(error instanceof Error ? error.message : 'Не удалось сохранить карточку.');
    } finally {
      setSavingCard(false);
    }
  };

  const removeSavedCard = async (cardId: string) => {
    try {
      await deleteSavedCard(cardId);
      setSavedCards((list) => list.filter((card) => card.id !== cardId));
    } catch (error) {
      setCardError(error instanceof Error ? error.message : 'Не удалось удалить карточку.');
    }
  };

  const size = cardFormatLabel(design.format);
  const layoutHint = LAYOUTS.find((item) => item.key === design.layout)?.hint ?? '';
  const photoModeHint = PHOTO_MODES.find((item) => item.key === design.photoMode)?.hint ?? '';
  const canAdjustPhoto = Boolean(photo) && design.photoMode !== 'off';
  /** Фон карточки: либо сцена шаблона, либо своё фото — не смешиваем. */
  const photoBackground = Boolean(photo) && design.photoMode === 'cover';
  const accentLabel = design.accent.toUpperCase();
  const planetLabel = PLANETS.find((item) => item.key === design.planet)?.label ?? '';

  const styleSummary = photoBackground
    ? `своё фото · ${FORMATS.find((item) => item.key === design.format)?.label ?? size}`
    : `${design.template.name} · ${FORMATS.find((item) => item.key === design.format)?.label ?? size}`;
  const photoSummary = photo
    ? `${PHOTO_MODES.find((item) => item.key === design.photoMode)?.label ?? 'кадр'}`
    : 'кадр не приложен';
  const textSummary = name.trim() || 'Без имени';
  const detailsSummary = `${planetLabel} · затемнение ${design.veil}`;

  const primary = (
    <Button
      size="lg"
      icon="send"
      onClick={publish}
      loading={publishing}
      disabled={publishing}
      title="Опубликовать карточку в ленте и на своей странице"
    >
      Выложить
    </Button>
  );

  const secondary = (
    <Button
      size="lg"
      variant="ghost"
      icon="download"
      onClick={download}
      loading={downloading}
      disabled={downloading}
    >
      Скачать PNG
    </Button>
  );

  return (
    <AppShell>
      <div className="studio">
        <header className="studio__head">
          <div className="studio__head-copy">
            <span className="eyebrow">конструктор изображений</span>
            <h1 className="studio__title">Генератор карточек</h1>
            <p className="studio__lead">
              Соберите карточку-воспоминание и опубликуйте её в ленту — запись появится и на
              вашей странице. Все настройки на одном экране, файл {size} сохраняется отдельно.
            </p>
          </div>

          {isApiMode && (
            <div className="studio__head-actions">
              <Button
                size="sm"
                variant="ghost"
                icon="cards"
                iconSide="left"
                onClick={() => void saveToCards()}
                loading={savingCard}
                disabled={savingCard}
              >
                Сохранить карточку
              </Button>
            </div>
          )}
        </header>

        <div className="studio__layout">
          <div className="studio__preview">
            {/* Сцена фиксированной высоты: карточка масштабируется ровно,
                интерфейс не прыгает при смене формата. */}
            <div className="studio__preview-stage">
              <div
                className={
                  dragging
                    ? `studio__frame studio__frame--${design.format} studio__frame--dragging`
                    : `studio__frame studio__frame--${design.format}`
                }
                onPointerDown={startDrag}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
              >
                <canvas ref={canvasRef} className="studio__canvas" aria-label="Превью карточки" />
                {flash > 0 && <span className="studio__flash" key={flash} aria-hidden="true" />}
              </div>
            </div>
            <p className="studio__preview-note">
              Превью — тот же файл, что уйдёт в пост и при скачивании. Текст можно тянуть
              мышкой прямо по карточке.
            </p>
            <div className="studio__preview-actions">
              {primary}
              {secondary}
            </div>

            {published && (
              <Notice
                tone="success"
                title="Карточка в ленте"
                action={
                  <div className="studio__notice-actions">
                    <Button size="sm" icon="feed" iconSide="left" onClick={() => navigate('/feed')}>
                      Открыть ленту
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => navigate('/me')}>
                      В профиль
                    </Button>
                  </div>
                }
              >
                Пост уже виден в ленте и на вашей странице. Можно собрать следующий вариант.
              </Notice>
            )}

            {publishError && (
              <Notice tone="danger" title="Не выложилось">
                {publishError}
              </Notice>
            )}

            {cardError && (
              <Notice tone="danger" title="Карточка не сохранилась">
                {cardError}
              </Notice>
            )}

            {cardNotice && <Notice tone="success">{cardNotice}</Notice>}

            {isApiMode && (
              <section className="studio__saved">
                <div className="studio__saved-head">
                  <h2 className="studio__saved-title">Мои карточки</h2>
                  <span className="studio__saved-count">{savedCards.length}</span>
                </div>
                {savedCards.length === 0 ? (
                  <p className="studio__saved-empty">
                    Сохранённые карточки появятся здесь и будут доступны с любого устройства.
                  </p>
                ) : (
                  <ul className="studio__saved-list">
                    {savedCards.map((card) => (
                      <li className="studio__saved-item" key={card.id}>
                        <img className="studio__saved-image" src={card.image_url} alt="" />
                        <div className="studio__saved-meta">
                          <span className="studio__saved-name">{card.title}</span>
                          <span className="studio__saved-hint">
                            {card.template} · {formatRelative(card.created_at)}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="studio__saved-remove"
                          onClick={() => void removeSavedCard(card.id)}
                          aria-label="Удалить карточку"
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </div>

          <form className="studio__form" onSubmit={(event) => event.preventDefault()}>
            <StudioGroup
              title="Шаблон и формат"
              summary={styleSummary}
              open={openGroups.style}
              onToggle={() => toggleGroup('style')}
            >
              <div className="studio__source" role="radiogroup" aria-label="Фон карточки">
                <button
                  type="button"
                  role="radio"
                  aria-checked={!photoBackground}
                  className={
                    photoBackground ? 'studio__source-option' : 'studio__source-option studio__source-option--active'
                  }
                  onClick={() => patch({ photoMode: 'off' })}
                >
                  <span className="studio__source-swatch studio__source-swatch--scene" aria-hidden="true" />
                  Шаблон
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={photoBackground}
                  className={
                    photoBackground ? 'studio__source-option studio__source-option--active' : 'studio__source-option'
                  }
                  onClick={() => {
                    if (photo) {
                      patch({ photoMode: 'cover' });
                      return;
                    }
                    // Фото ещё нет — сразу открываем выбор файла, чтобы не гадать.
                    coverAfterLoad.current = true;
                    galleryRef.current?.click();
                  }}
                >
                  <span className="studio__source-swatch studio__source-swatch--photo" aria-hidden="true" />
                  Своё фото
                </button>
              </div>

              {photoBackground ? (
                <div className="studio__source-note">
                  {photoUrl && <img className="studio__photo-preview" src={photoUrl} alt="" />}
                  <p className="studio__source-text">
                    Фон — ваше фото. Шаблон сейчас задаёт только цвет акцента для текста.
                  </p>
                  <button type="button" className="studio__inline-action" onClick={() => patch({ photoMode: 'off' })}>
                    Вернуть сцену шаблона
                  </button>
                </div>
              ) : (
                <div className="studio__templates">
                  {CARD_TEMPLATES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={
                        item.id === design.template.id
                          ? 'studio__template studio__template--active'
                          : 'studio__template'
                      }
                      onClick={() => chooseTemplate(item.id)}
                      aria-pressed={item.id === design.template.id}
                    >
                      <span
                        className="studio__swatch"
                        style={{ background: item.colors[1] }}
                        aria-hidden="true"
                      >
                        <span
                          className="studio__swatch-planet"
                          style={{ background: item.accent }}
                        />
                      </span>
                      <span className="studio__template-name">{item.name}</span>
                    </button>
                  ))}
                </div>
              )}

              <input
                ref={galleryRef}
                className="visually-hidden"
                type="file"
                accept="image/*"
                onChange={handlePhoto}
                tabIndex={-1}
                aria-hidden="true"
              />

              <div className="studio__formats" role="group" aria-label="Формат карточки">
                {FORMATS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={
                      design.format === item.key
                        ? 'studio__format studio__format--active'
                        : 'studio__format'
                    }
                    onClick={() => patch({ format: item.key })}
                    aria-pressed={design.format === item.key}
                  >
                    <span
                      className={`studio__format-shape studio__format-shape--${item.shape}`}
                      aria-hidden="true"
                    />
                    {item.label}
                  </button>
                ))}
                <span className="studio__formats-note">{size} px</span>
              </div>

              <button type="button" className="studio__inline-action" onClick={another}>
                <Icon name="sparkles" size={15} />
                Другой вариант
              </button>
            </StudioGroup>

            <StudioGroup
              title="Кадр"
              summary={photoSummary}
              open={openGroups.photo}
              onToggle={() => toggleGroup('photo')}
            >
              <div
                className={photo ? 'studio__photo studio__photo--filled' : 'studio__photo'}
                onDragOver={(event) => event.preventDefault()}
                onDrop={handleDrop}
              >
                <label className="studio__attach">
                  <input
                    className="visually-hidden"
                    type="file"
                    accept="image/*"
                    onChange={handlePhoto}
                  />
                  <Icon name="image" size={17} />
                  {photo ? 'Из галереи' : 'Приложить фото'}
                </label>
                <label className="studio__attach">
                  <input
                    className="visually-hidden"
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhoto}
                  />
                  <Icon name="camera" size={17} />
                  Снять
                </label>
                {photo && photoUrl && (
                  <>
                    <img className="studio__photo-preview" src={photoUrl} alt="" />
                    <button
                      type="button"
                      className="studio__photo-remove"
                      onClick={removePhoto}
                    >
                      Убрать
                    </button>
                  </>
                )}
              </div>
              <p className="studio__hint">
                JPG или PNG до 12 МБ. С телефона можно выбрать из галереи или снять сразу.
              </p>
              {photoError && <p className="studio__error" role="alert">{photoError}</p>}

              <div className="studio__chips">
                {PHOTO_MODES.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={
                      design.photoMode === item.key
                        ? 'studio__chip studio__chip--active'
                        : 'studio__chip'
                    }
                    onClick={() => patch({ photoMode: item.key })}
                    aria-pressed={design.photoMode === item.key}
                    title={item.hint}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <p className="studio__hint">
                Сейчас: {photoModeHint}.{!photo && ' Приложите фото, чтобы кадр появился на карточке.'}
              </p>

              <RangeField
                label="Приближение кадра"
                value={Math.round(design.photoZoom * 100)}
                min={100}
                max={180}
                step={1}
                disabled={!canAdjustPhoto}
                onChange={(value) => patch({ photoZoom: value / 100 })}
              />
              <RangeField
                label="Фокус кадра по вертикали"
                value={design.photoShift}
                min={0}
                max={100}
                disabled={!canAdjustPhoto}
                onChange={(value) => patch({ photoShift: value })}
              />
            </StudioGroup>

            <StudioGroup
              title="Текст и раскладка"
              summary={textSummary}
              open={openGroups.text}
              onToggle={() => toggleGroup('text')}
            >
              <div className="studio__chips">
                {LAYOUTS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={
                      design.layout === item.key
                        ? 'studio__chip studio__chip--active'
                        : 'studio__chip'
                    }
                    onClick={() => patch({ layout: item.key })}
                    aria-pressed={design.layout === item.key}
                    title={item.hint}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <p className="studio__hint">
                Раскладка: {layoutHint}. Текст можно сдвинуть — тяните его прямо на превью.
              </p>
              {(design.textX !== 0 || design.textY !== 0) && (
                <button
                  type="button"
                  className="studio__inline-action"
                  onClick={() => patch({ textX: 0, textY: 0 })}
                >
                  <Icon name="reverse" size={14} />
                  Вернуть текст на место
                </button>
              )}

              <div className="studio__row">
                <TextField
                  label="Имя"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value.slice(0, 32));
                    setPublished(null);
                  }}
                  maxLength={32}
                  placeholder="Как подписать карточку"
                />
              </div>

              <RangeField
                label="Сдвиг текста по вертикали"
                value={Math.round(design.textY * 100)}
                min={-30}
                max={18}
                onChange={(value) => patch({ textY: value / 100 })}
              />
              <RangeField
                label="Сдвиг текста по горизонтали"
                value={Math.round(design.textX * 100)}
                min={-24}
                max={24}
                onChange={(value) => patch({ textX: value / 100 })}
              />

              <div className="studio__field">
                <label className="studio__label" htmlFor="studio-quote">
                  Подпись
                  <span className="studio__count">{quote.length} / 140</span>
                </label>
                <textarea
                  id="studio-quote"
                  className="studio__textarea"
                  value={quote}
                  onChange={(event) => {
                    setQuote(event.target.value.slice(0, 140));
                    setPublished(null);
                  }}
                  rows={3}
                  maxLength={140}
                  placeholder="Одна-две строки, которые хочется сохранить"
                />
              </div>
            </StudioGroup>

            <StudioGroup
              title="Акцент и планета"
              summary={detailsSummary}
              open={openGroups.details}
              onToggle={() => toggleGroup('details')}
            >
              <div className="studio__accents">
                {CARD_ACCENTS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={
                      design.accent === color
                        ? 'studio__accent studio__accent--active'
                        : 'studio__accent'
                    }
                    style={{ background: color }}
                    onClick={() => patch({ accent: color })}
                    aria-label={`Акцент ${color}`}
                    aria-pressed={design.accent === color}
                  />
                ))}
                <label className="studio__color" title={`Свой цвет: ${accentLabel}`}>
                  <input
                    type="color"
                    value={design.accent}
                    onChange={(event) => patch({ accent: event.target.value })}
                    aria-label="Свой цвет акцента"
                  />
                </label>
              </div>

              {photoBackground ? (
                <p className="studio__hint">
                  Планета скрыта: фон карточки — ваше фото. Верните сцену шаблона, чтобы
                  снова включить планету.
                </p>
              ) : (
                <>
                  <div className="studio__chips">
                    {PLANETS.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        className={
                          design.planet === item.key
                            ? 'studio__chip studio__chip--active'
                            : 'studio__chip'
                        }
                        onClick={() => patch({ planet: item.key })}
                        aria-pressed={design.planet === item.key}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <RangeField
                    label="Размер планеты"
                    value={Math.round(design.planetScale * 100)}
                    min={60}
                    max={140}
                    step={1}
                    disabled={design.planet === 'none'}
                    onChange={(value) => patch({ planetScale: value / 100 })}
                  />
                </>
              )}
              <RangeField
                label="Затемнение под текст"
                value={design.veil}
                min={0}
                max={95}
                onChange={(value) => patch({ veil: value })}
              />

              <div className="studio__chips">
                <button
                  type="button"
                  className={design.showLogo ? 'studio__chip studio__chip--active' : 'studio__chip'}
                  onClick={() => patch({ showLogo: !design.showLogo })}
                  aria-pressed={design.showLogo}
                >
                  Логотип
                </button>
                <button
                  type="button"
                  className={design.showQuote ? 'studio__chip studio__chip--active' : 'studio__chip'}
                  onClick={() => patch({ showQuote: !design.showQuote })}
                  aria-pressed={design.showQuote}
                >
                  Подпись
                </button>
                <button
                  type="button"
                  className={design.showFrame ? 'studio__chip studio__chip--active' : 'studio__chip'}
                  onClick={() => patch({ showFrame: !design.showFrame })}
                  aria-pressed={design.showFrame}
                >
                  Обводка
                </button>
              </div>
            </StudioGroup>

            <div className="studio__actions">
              <Button variant="quiet" size="sm" onClick={reset}>
                Сбросить всё
              </Button>
              <p className="studio__actions-note">
                «Выложить» публикует карточку как пост. «Другой вариант» подберёт новый
                шаблон и раскладку, сохранив имя и подпись.
              </p>
            </div>
          </form>
        </div>

        <div className="studio__mobile-bar">
          <Button wide icon="send" onClick={publish} loading={publishing} disabled={publishing}>
            Выложить
          </Button>
          <Button wide variant="ghost" icon="download" onClick={download} loading={downloading}>
            PNG
          </Button>
        </div>
      </div>
    </AppShell>
  );
}
