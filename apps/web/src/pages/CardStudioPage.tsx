import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { AppShell } from '../components/AppShell';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { TextField } from '../components/TextField';
import { getCurrentUser } from '../logic/socialStub';
import { CARD_TEMPLATES, templateById, type CardFormat } from '../logic/cardTemplates';
import { drawCard } from '../logic/cardImage';
import './card-studio.css';

const PHOTO_LIMIT = 8 * 1024 * 1024;
const DEFAULT_QUOTE = 'Собираем обломки орбиты в одну ленту.';

export function CardStudioPage() {
  const current = getCurrentUser();

  const [templateId, setTemplateId] = useState(CARD_TEMPLATES[0].id);
  const [format, setFormat] = useState<CardFormat>('portrait');
  const [name, setName] = useState(current.name);
  const [username, setUsername] = useState(current.username);
  const [quote, setQuote] = useState(DEFAULT_QUOTE);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const template = templateById(templateId);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawCard(canvas, { template, format, name, username, quote, photo });
  }, [template, format, name, username, quote, photo]);

  useEffect(() => {
    const timer = window.setTimeout(draw, 80);
    return () => window.clearTimeout(timer);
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

  const handlePhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setPhotoError('Нужен файл изображения.');
      return;
    }
    if (file.size > PHOTO_LIMIT) {
      setPhotoError('Файл больше 8 МБ.');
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
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      setPhotoError('Не удалось прочитать изображение.');
    };
    image.src = url;
  };

  const removePhoto = () => {
    setPhotoUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
    setPhoto(null);
  };

  useEffect(() => () => {
    setPhotoUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
  }, []);

  const shuffle = () => {
    const index = CARD_TEMPLATES.findIndex((item) => item.id === templateId);
    const next = CARD_TEMPLATES[(index + 1) % CARD_TEMPLATES.length];
    setTemplateId(next.id);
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
      link.download = `spacehack-${username.trim() || 'card'}.png`;
      link.click();
      URL.revokeObjectURL(url);
    }, 'image/png');
  };

  const size = format === 'portrait' ? '1080 × 1350' : '1080 × 1080';

  return (
    <AppShell>
      <div className="studio">
        <header className="studio__head">
          <div>
            <h1 className="studio__title">Генератор карточек</h1>
            <p className="studio__lead">
              Текст и один кадр — в карточку-воспоминание. Скачивается PNG {size}.
              Больше в ТЗ не нужно: без видео и лишних эффектов.
            </p>
          </div>
          <Button variant="quiet" size="sm" icon="sparkles" onClick={shuffle}>
            Другой шаблон
          </Button>
        </header>

        <div className="studio__layout">
          <form className="studio__form" onSubmit={(event) => event.preventDefault()}>
            <fieldset className="studio__group">
              <legend className="studio__legend">Шаблон</legend>
              <div className="studio__templates">
                {CARD_TEMPLATES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={
                      item.id === templateId
                        ? 'studio__template studio__template--active'
                        : 'studio__template'
                    }
                    onClick={() => setTemplateId(item.id)}
                    aria-pressed={item.id === templateId}
                  >
                    <span
                      className="studio__swatch"
                      style={{
                        background: `linear-gradient(150deg, ${item.colors[0]}, ${item.colors[1]} 55%, ${item.colors[2]})`,
                      }}
                      aria-hidden="true"
                    >
                      <span
                        className="studio__swatch-planet"
                        style={{ background: item.accent }}
                      />
                    </span>
                    <span className="studio__template-name">{item.name}</span>
                    <span className="studio__template-hint">{item.hint}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="studio__group">
              <legend className="studio__legend">Формат</legend>
              <div className="studio__formats">
                <button
                  type="button"
                  className={format === 'portrait' ? 'studio__format studio__format--active' : 'studio__format'}
                  onClick={() => setFormat('portrait')}
                  aria-pressed={format === 'portrait'}
                >
                  <span className="studio__format-shape studio__format-shape--portrait" aria-hidden="true" />
                  Портрет 4:5
                </button>
                <button
                  type="button"
                  className={format === 'square' ? 'studio__format studio__format--active' : 'studio__format'}
                  onClick={() => setFormat('square')}
                  aria-pressed={format === 'square'}
                >
                  <span className="studio__format-shape studio__format-shape--square" aria-hidden="true" />
                  Квадрат 1:1
                </button>
              </div>
            </fieldset>

            <div className="studio__row">
              <TextField
                label="Имя"
                value={name}
                onChange={(event) => setName(event.target.value.slice(0, 32))}
                maxLength={32}
                placeholder="Как подписать карточку"
              />
              <TextField
                label="Username"
                prefix="@"
                value={username}
                onChange={(event) => setUsername(event.target.value.replace(/\s+/g, '').slice(0, 24))}
                maxLength={24}
                placeholder="username"
              />
            </div>

            <div className="studio__field">
              <label className="studio__label" htmlFor="studio-quote">
                Подпись
                <span className="studio__count">{quote.length} / 140</span>
              </label>
              <textarea
                id="studio-quote"
                className="studio__textarea"
                value={quote}
                onChange={(event) => setQuote(event.target.value.slice(0, 140))}
                rows={3}
                maxLength={140}
                placeholder="Одна-две строки, которые хочется сохранить"
              />
            </div>

            <div className="studio__field">
              <span className="studio__label">Кадр</span>
              <div className="studio__photo">
                <label className="studio__attach">
                  <input
                    className="visually-hidden"
                    type="file"
                    accept="image/*"
                    onChange={handlePhoto}
                  />
                  <Icon name="image" size={17} />
                  {photo ? 'Заменить кадр' : 'Приложить кадр'}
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
              {photoError && <p className="studio__error" role="alert">{photoError}</p>}
              <p className="studio__note">
                Без кадра используется космический фон шаблона. Кадр растягивается
                на всю карточку, текст остаётся читаемым за счёт затемнения.
              </p>
            </div>

            <div className="studio__actions">
              <Button type="button" icon="download" onClick={download} loading={downloading}>
                Скачать PNG
              </Button>
              <Button
                type="button"
                variant="quiet"
                onClick={() => {
                  setTemplateId(CARD_TEMPLATES[0].id);
                  setFormat('portrait');
                  setName(current.name);
                  setUsername(current.username);
                  setQuote(DEFAULT_QUOTE);
                  removePhoto();
                }}
              >
                Сбросить
              </Button>
            </div>
          </form>

          <div className="studio__preview">
            <div className={format === 'portrait' ? 'studio__frame studio__frame--portrait' : 'studio__frame'}>
              <canvas ref={canvasRef} className="studio__canvas" aria-label="Превью карточки" />
            </div>
            <p className="studio__preview-note">
              Превью — тот же файл, что и при скачивании, только уменьшенный.
            </p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
