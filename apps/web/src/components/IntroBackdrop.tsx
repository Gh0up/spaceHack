import { useEffect, useRef, useState } from 'react';
import { useIntroVariant } from '../hooks/useIntroVariant';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { Icon } from './Icon';
import './intro-backdrop.css';

/**
 * Фон входа: ГОТОВОЕ ВИДЕО под нужную пропорцию экрана.
 *
 * Почему видео: на слабых телефонах дорого рендерить анимацию каждый раз.
 * Здесь только декодирование mp4. Для каждой пропорции — свой ролик
 * (телефон, широкий телефон/фолд, фолд, планшет-альбом, десктоп), поэтому
 * композиция не обрезается и поворот планшета не ломает кадр.
 *
 * «Машина времени» как слоистая 2D-анимация живёт в components/TimeMachine.tsx:
 * она проигрывается один раз при входе, а дальше фоном остаётся видео.
 *
 * Обратное воспроизведение: браузеры не поддерживают отрицательный playbackRate,
 * поэтому заранее отрендерен обратный файл, а компонент переключает fwd/rev
 * «пинг-понгом» (вперёд → назад → вперёд) без видимого стыка.
 */
interface IntroBackdropProps {
  /** Плавающие кнопки «пауза/реверс». На экранах с карточкой они мешают. */
  controls?: boolean;
}

export function IntroBackdrop({ controls = true }: IntroBackdropProps) {
  const variant = useIntroVariant();
  const reducedMotion = useReducedMotion();

  const [direction, setDirection] = useState<'forward' | 'reverse'>('forward');
  const [paused, setPaused] = useState(reducedMotion);
  const [enabled, setEnabled] = useState(() => {
    if (typeof navigator === 'undefined') return true;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const cores = navigator.hardwareConcurrency ?? 8;
    const memory =
      (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;

    // Слабые устройства и экономия трафика — постер вместо видео.
    // Включить обратно можно кнопкой паузы/воспроизведения.
    return !(connection?.saveData || cores <= 2 || memory <= 2);
  });
  const [failed, setFailed] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const progressRef = useRef(0);

  const src = direction === 'forward' ? variant.forward : variant.reverse;

  // Восстанавливаем позицию при смене ролика (поворот экрана, реверс).
  useEffect(() => {
    if (!enabled) return;
    const video = videoRef.current;
    if (!video) return;

    setFailed(false);
    let cancelled = false;

    const restore = () => {
      if (cancelled) return;
      const duration = video.duration;
      if (Number.isFinite(duration) && duration > 0.1) {
        video.currentTime = Math.min(progressRef.current * duration, Math.max(duration - 0.05, 0));
      }
      if (!paused) void video.play().catch(() => undefined);
    };

    video.load();
    if (video.readyState >= 1) restore();
    else video.addEventListener('loadedmetadata', restore, { once: true });

    return () => {
      cancelled = true;
      video.removeEventListener('loadedmetadata', restore);
    };
    // paused намеренно не в зависимостях: позицию восстанавливаем только при смене src.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, enabled]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (paused) video.pause();
    else void video.play().catch(() => undefined);
  }, [paused, src]);

  // В фоновой вкладке видео не декодируем: меньше нагрузки и расхода батареи.
  useEffect(() => {
    const onVisibility = () => {
      const video = videoRef.current;
      if (!video) return;
      if (document.hidden) video.pause();
      else if (!paused) void video.play().catch(() => undefined);
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [paused]);

  // Лёгкий параллакс фона за курсором (только точный указатель, только не reduced-motion).
  useEffect(() => {
    if (reducedMotion || !window.matchMedia('(pointer: fine)').matches) return;
    let frame = 0;

    const onMove = (event: PointerEvent) => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const x = (event.clientX / window.innerWidth - 0.5) * 8;
        const y = (event.clientY / window.innerHeight - 0.5) * 5;
        const video = videoRef.current;
        if (video) video.style.transform = `translate3d(${-x}px, ${-y}px, 0) scale(1.04)`;
      });
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.cancelAnimationFrame(frame);
    };
  }, [reducedMotion]);

  const handleEnded = () => {
    progressRef.current = 0;
    setDirection((current) => (current === 'forward' ? 'reverse' : 'forward'));
  };

  const flipDirection = () => {
    const video = videoRef.current;
    const ratio = video && video.duration ? video.currentTime / video.duration : progressRef.current;
    progressRef.current = 1 - Math.min(Math.max(ratio, 0), 1);
    setDirection((current) => (current === 'forward' ? 'reverse' : 'forward'));
  };

  const showVideo = enabled && !failed;

  return (
    <>
      <div className="intro">
        {showVideo ? (
          <video
            ref={videoRef}
            className="intro__video"
            src={src}
            poster={variant.poster}
            muted
            playsInline
            preload="auto"
            disablePictureInPicture
            tabIndex={-1}
            aria-hidden="true"
            onEnded={handleEnded}
            onTimeUpdate={() => {
              const video = videoRef.current;
              if (video && video.duration) progressRef.current = video.currentTime / video.duration;
            }}
            onError={() => setFailed(true)}
          />
        ) : (
          <img className="intro__poster" src={variant.poster} alt="" />
        )}
        <div className="intro__scrim" />
        <div className="intro__grain" />
      </div>

      <div
        className={['intro-controls', controls ? '' : 'intro-controls--hidden'].filter(Boolean).join(' ')}
        aria-label="Управление фоновой анимацией"
        hidden={!controls}
      >
        <button
          type="button"
          className="intro-controls__button"
          onClick={() => {
            setEnabled(true);
            setPaused((current) => !current);
          }}
          aria-label={paused ? 'Включить фоновую анимацию' : 'Поставить фоновую анимацию на паузу'}
          title={paused ? 'Включить' : 'Пауза'}
        >
          <Icon name={paused ? 'play' : 'pause'} size={14} />
        </button>
        <button
          type="button"
          className="intro-controls__button"
          onClick={flipDirection}
          aria-label="Пустить анимацию в обратную сторону"
          title="Реверс"
        >
          <Icon name="reverse" size={15} />
        </button>
      </div>
    </>
  );
}
