import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import './image-lightbox.css';

interface ImageLightboxProps {
  src: string;
  alt?: string;
  onClose: () => void;
}

/**
 * Просмотр фото в полный размер.
 *
 * Крестик закрытия — в правом верхнем углу. Появление и исчезновение
 * плавные: перед размонтированием проигрывается обратная анимация.
 * Клик по снимку переключает «вписать» и «увеличить», Esc закрывает.
 */
export function ImageLightbox({ src, alt = '', onClose }: ImageLightboxProps) {
  const [zoomed, setZoomed] = useState(false);
  const [closing, setClosing] = useState(false);

  // Полное исчезновение: сначала анимация, потом размонтирование.
  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(onClose, 200);
    return () => window.clearTimeout(timer);
  }, [closing, onClose]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setClosing(true);
    };
    document.addEventListener('keydown', onKey);

    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, []);

  const close = () => setClosing(true);

  return (
    <div
      className={closing ? 'lightbox lightbox--closing' : 'lightbox'}
      role="dialog"
      aria-modal="true"
      aria-label="Просмотр фото"
      onClick={close}
    >
      <button
        type="button"
        className="lightbox__close"
        onClick={(event) => {
          event.stopPropagation();
          close();
        }}
        aria-label="Закрыть просмотр"
        title="Закрыть (Esc)"
        autoFocus
      >
        <Icon name="close" size={20} />
      </button>

      <div
        className={zoomed ? 'lightbox__stage lightbox__stage--zoomed' : 'lightbox__stage'}
      >
        <img
          className={zoomed ? 'lightbox__image lightbox__image--zoomed' : 'lightbox__image'}
          src={src}
          alt={alt}
          onClick={(event) => {
            event.stopPropagation();
            setZoomed((value) => !value);
          }}
        />
      </div>

      <p className="lightbox__hint">
        {zoomed ? 'Клик по фото — уменьшить' : 'Клик по фото — увеличить'} · Esc — закрыть
      </p>
    </div>
  );
}