import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import './image-lightbox.css';

interface ImageLightboxProps {
  src: string;
  alt?: string;
  onClose: () => void;
}

/**
 * Просмотр фото в полный размер: как в мессенджерах — клик по снимку
 * увеличивает его, повторный клик возвращает вписать-в-экран.
 */
export function ImageLightbox({ src, alt = '', onClose }: ImageLightboxProps) {
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);

    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="Просмотр фото" onClick={onClose}>
      <div
        className="lightbox__bar"
        onClick={(event) => event.stopPropagation()}
      >
        <span className="lightbox__hint">
          {zoomed ? 'Клик по фото — уменьшить' : 'Клик по фото — увеличить'}
        </span>
        <button
          type="button"
          className="lightbox__close"
          onClick={onClose}
          aria-label="Закрыть просмотр"
          autoFocus
        >
          <Icon name="close" size={18} />
        </button>
      </div>

      <span
        className="lightbox__bg"
        style={{ backgroundImage: `url("${src}")` }}
        aria-hidden="true"
      />

      <div
        className={zoomed ? 'lightbox__stage lightbox__stage--zoomed' : 'lightbox__stage'}
        onClick={(event) => event.stopPropagation()}
      >
        <img
          className={zoomed ? 'lightbox__image lightbox__image--zoomed' : 'lightbox__image'}
          src={src}
          alt={alt}
          onClick={() => setZoomed((value) => !value)}
        />
      </div>
    </div>
  );
}
