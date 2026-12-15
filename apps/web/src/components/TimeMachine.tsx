import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { TIME_MACHINE_EVENT } from './time-machine-events';
import './time-machine.css';

/**
 * «Машина времени» — входная анимация из ТЗ.
 *
 * Это 2D-слои, а не 3D-сцена: каждый слой — отдельный div/SVG со своим
 * параллаксом и скоростью. Слои только трансформируются (transform/opacity),
 * поэтому эффект дешёвый и не грузит слабые телефоны.
 *
 * Слои по глубине:
 *   1. nebula   — дальняя туманность (медленный дрейф);
 *   2. stars    — звёздное поле (сходится к центру);
 *   3. streaks  — warp-линии скорости;
 *   4. planet   — планета с кольцами (приближается сбоку);
 *   5. dust     — передняя пыль (быстрее всех).
 *
 * Проигрывается один раз за сессию, скипается кнопкой/Esc, уважает
 * prefers-reduced-motion. Повторить можно из футера главной или дизайн-кита.
 */

const SESSION_KEY = 'spacehack.timeMachineSeen';

type Phase = 'idle' | 'playing' | 'leaving';

const DUST = Array.from({ length: 16 }, (_, index) => index);
const STREAKS = Array.from({ length: 10 }, (_, index) => index);

export function TimeMachine() {
  const [phase, setPhase] = useState<Phase>(() => {
    if (typeof window === 'undefined') return 'idle';
    const mode = new URLSearchParams(window.location.search).get('intro');
    if (mode === 'off') {
      window.sessionStorage.setItem(SESSION_KEY, '1');
      return 'idle';
    }
    if (mode === 'on') {
      window.sessionStorage.removeItem(SESSION_KEY);
      return 'playing';
    }
    return window.sessionStorage.getItem(SESSION_KEY) ? 'idle' : 'playing';
  });
  const timerRef = useRef<number | undefined>(undefined);
  const gradientId = useId();

  const finish = useCallback((markSeen: boolean) => {
    window.clearTimeout(timerRef.current);
    if (markSeen) window.sessionStorage.setItem(SESSION_KEY, '1');
    setPhase((current) => (current === 'playing' ? 'leaving' : current));
    timerRef.current = window.setTimeout(() => setPhase('idle'), 560);
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    timerRef.current = window.setTimeout(() => finish(true), reduced ? 1200 : 3000);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') finish(true);
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.clearTimeout(timerRef.current);
      window.removeEventListener('keydown', onKey);
    };
  }, [phase, finish]);

  useEffect(() => {
    const restart = () => {
      window.clearTimeout(timerRef.current);
      setPhase('playing');
    };
    window.addEventListener(TIME_MACHINE_EVENT, restart);
    return () => window.removeEventListener(TIME_MACHINE_EVENT, restart);
  }, []);

  if (phase === 'idle') return null;

  return (
    <div
      className={phase === 'leaving' ? 'time-machine time-machine--leaving' : 'time-machine'}
      role="presentation"
    >
      <div className="time-machine__scene" aria-hidden="true">
        <div className="time-machine__layer time-machine__layer--nebula" />
        <div className="time-machine__layer time-machine__layer--stars" />
        <div className="time-machine__layer time-machine__layer--stars time-machine__layer--stars-near" />

        <div className="time-machine__layer time-machine__layer--streaks">
          {STREAKS.map((index) => (
            <span
              key={index}
              className="time-machine__streak"
              style={{ ['--streak-angle' as string]: `${index * 36}deg`, ['--streak-delay' as string]: `${index * 22}ms` }}
            />
          ))}
        </div>

        <div className="time-machine__layer time-machine__layer--planet">
          <svg className="time-machine__planet" viewBox="0 0 220 220" focusable="false">
            <defs>
              <linearGradient id={gradientId} x1="60" y1="55" x2="170" y2="175" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#e2d4ff" />
                <stop offset="0.5" stopColor="#9a7bff" />
                <stop offset="1" stopColor="#4c2f9c" />
              </linearGradient>
            </defs>
            <ellipse cx="110" cy="110" rx="101" ry="30" transform="rotate(-17 110 110)" fill="none" stroke="#8b6dff" strokeWidth="2.4" strokeOpacity="0.75" />
            <ellipse cx="110" cy="110" rx="86" ry="24" transform="rotate(-17 110 110)" fill="none" stroke="#63e6ff" strokeWidth="1.4" strokeOpacity="0.55" />
            <circle cx="110" cy="110" r="52" fill={`url(#${gradientId})`} />
            <ellipse cx="110" cy="110" rx="101" ry="30" transform="rotate(-17 110 110)" fill="none" stroke="#cfc0ff" strokeWidth="2.4" strokeOpacity="0.9" strokeDasharray="150 220" />
            <path d="M74 82a52 52 0 0 1 34-18" fill="none" stroke="#f4f1ff" strokeOpacity="0.7" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>

        <div className="time-machine__layer time-machine__layer--dust">
          {DUST.map((index) => (
            <span
              key={index}
              className="time-machine__mote"
              style={{
                ['--mote-x' as string]: `${(index * 37) % 100}%`,
                ['--mote-y' as string]: `${(index * 53) % 100}%`,
                ['--mote-delay' as string]: `${index * 30}ms`,
                ['--mote-size' as string]: `${index % 3 === 0 ? 3 : 2}px`,
              }}
            />
          ))}
        </div>

        <div className="time-machine__veil" />
        <div className="time-machine__flash" />
      </div>

      <div className="time-machine__content">
        <span className="time-machine__eyebrow">машина времени</span>
        <p className="time-machine__title">
          space<span className="time-machine__title-accent">Hack</span>
        </p>
        <p className="time-machine__caption">Собираем обломки орбиты в одну ленту</p>
        <div className="time-machine__progress" aria-hidden="true">
          <span className="time-machine__progress-fill" />
        </div>
      </div>

      <button type="button" className="time-machine__skip" onClick={() => finish(true)}>
        Пропустить
      </button>
    </div>
  );
}
