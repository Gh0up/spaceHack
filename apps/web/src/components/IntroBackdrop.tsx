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
 * Ролик проигрывается ОДИН раз и замирает: постер под видео — это тот же
 * кадр, поэтому после финала картинка мягко переходит в статичную сцену.
 * Так вход не «крутится» бесконечно поверх формы, а возвращение назад
 * (лента → профиль → вход) не перезапускает анимацию.
 *
 * Компонент монтируется один раз в App.tsx, а не на каждой странице:
 * раньше каждый переход создавал новый <video>, из-за чего сайт мигал.
 *
 * «Машина времени» как слоистая 2D-анимация живёт в components/TimeMachine.tsx:
 * она проигрывается один раз при входе, а дальше фоном остаётся видео.
 */
interface IntroBackdropProps {
  /** Плавающие кнопки «пауза/повторить». На экранах с карточкой они мешают. */
  controls?: boolean;
  /** Видео-фон. Внутри приложения он не нужен: там плотные панели. */
  video?: boolean;
}

type Phase = 'playing' | 'settled';

/** Слабые устройства и экономия трафика — сразу постер, без декодирования. */
function videoAvailable(): boolean {
  if (typeof navigator === 'undefined') return true;

  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  const cores = navigator.hardwareConcurrency ?? 8;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;

  return !(connection?.saveData || cores <= 2 || memory <= 2);
}

export function IntroBackdrop({ controls = true, video = true }: IntroBackdropProps) {
  const variant = useIntroVariant();
  const reducedMotion = useReducedMotion();

  const [enabled, setEnabled] = useState(videoAvailable);
  const [phase, setPhase] = useState<Phase>(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'settled' : 'playing',
  );
  const [paused, setPaused] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [failed, setFailed] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const progressRef = useRef(0);

  const showVideo = video && enabled && !failed;
  const playing = showVideo && phase === 'playing' && !paused;

  // Уважаем системную настройку: анимация не запускается сама.
  // Корректируем состояние прямо в рендере — без каскада эффектов.
  const [reducedSeen, setReducedSeen] = useState(reducedMotion);
  if (reducedSeen !== reducedMotion) {
    setReducedSeen(reducedMotion);
    if (reducedMotion) {
      setPaused(true);
      setPhase('settled');
    }
  }

  // Позиция при смене воркера (поворот экрана) — продолжаем с того же места.
  useEffect(() => {
    if (!showVideo) return;
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    const restore = () => {
      if (cancelled) return;
      const duration = video.duration;
      if (!Number.isFinite(duration) || duration <= 0.1) return;

      if (phase === 'settled') {
        video.currentTime = Math.max(duration - 0.04, 0);
      } else {
        video.currentTime = Math.min(progressRef.current * duration, Math.max(duration - 0.05, 0));
      }
    };

    video.load();
    if (video.readyState >= 1) restore();
    else video.addEventListener('loadedmetadata', restore, { once: true });

    return () => {
      cancelled = true;
      video.removeEventListener('loadedmetadata', restore);
    };
    // phase читаем только на момент смены ролика — дальше им управляет onEnded.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [variant.key, showVideo]);

  // Единственный источник управления воспроизведением.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (playing) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }, [playing, showVideo]);

  // В фоновой вкладке видео не декодируем: меньше нагрузки и расхода батареи.
  useEffect(() => {
    const onVisibility = () => {
      const video = videoRef.current;
      if (!video) return;
      if (document.hidden) video.pause();
      else if (playing) void video.play().catch(() => undefined);
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [playing]);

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

  const settle = () => {
    progressRef.current = 1;
    setPhase('settled');
  };

  const replay = () => {
    const video = videoRef.current;
    progressRef.current = 0;
    setFailed(false);
    setEnabled(true);
    setPaused(false);
    setPhase('playing');

    if (video) {
      try {
        video.currentTime = 0;
      } catch {
        // ролик ещё не готов — эффект playback подхватит после loadedmetadata
      }
    }
  };

  const togglePause = () => {
    if (phase === 'settled') {
      replay();
      return;
    }
    setPaused((current) => !current);
  };

  /** Ушли в приложение — ролик не держим в памяти и не перезапускаем при возврате. */
  useEffect(() => {
    if (!video) {
      progressRef.current = 1;
      // oxlint-disable-next-line react/set-state-in-effect -- синхронизация с маршрутом
      setPhase('settled');
    }
  }, [video]);

  return (
    <>
      {/* Внутри приложения ролик приглушён: в кадре запечён HUD станции,
          и без этого он просвечивал сквозь полупрозрачную шапку. */}
      <div className={video ? 'intro' : 'intro intro--app'}>
        {/* Постер — нижний слой: он виден до загрузки видео и после финала. */}
        <img className="intro__poster" src={variant.poster} alt="" decoding="async" />

        {showVideo && (
          <video
            ref={videoRef}
            className={(phase === 'settled' ? 'intro__video intro__video--settled' : 'intro__video')}
            src={variant.forward}
            poster={variant.poster}
            muted
            playsInline
            preload="auto"
            disablePictureInPicture
            tabIndex={-1}
            aria-hidden="true"
            onEnded={settle}
            onTimeUpdate={() => {
              const video = videoRef.current;
              if (video && video.duration) progressRef.current = video.currentTime / video.duration;
            }}
            onError={() => setFailed(true)}
          />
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
          onClick={togglePause}
          aria-label={phase === 'settled' ? 'Повторить фоновую анимацию' : paused ? 'Продолжить анимацию' : 'Поставить анимацию на паузу'}
          title={phase === 'settled' ? 'Ещё раз' : paused ? 'Продолжить' : 'Пауза'}
        >
          <Icon name={playing ? 'pause' : phase === 'settled' ? 'reverse' : 'play'} size={14} />
        </button>
      </div>
    </>
  );
}
