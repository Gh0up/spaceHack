import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { TIME_MACHINE_EVENT } from './time-machine-events';
import './time-machine.css';

/**
 * «Машина времени» — входная анимация из ТЗ.
 *
 * Это 2D-сцена: canvas-варп (звёзды летят в камеру), три плана туманности,
 * планета с кольцами, HUD с тайм-диалом и титры. Никакого 3D и никаких
 * фильтров: только transform/opacity в DOM и линии в canvas, поэтому сцена
 * держит 60 fps даже на слабом ноутбуке.
 *
 * Сценарий (4.6 с):
 *   0.0–0.6  — запуск: HUD, туманность, звёзды;
 *   0.6–2.2  — разгон: варп ускоряется, тайм-диал листает годы;
 *   2.2–2.7  — прыжок: вспышка, год улетает в камеру;
 *   2.7–4.6  — прибытие: планета встаёт на орбиту, появляется бренд.
 *
 * Проигрывается один раз за сессию, скипается кнопкой/Esc, уважает
 * prefers-reduced-motion. Повторить можно из футера главной или кита.
 */

const SESSION_KEY = 'spacehack.timeMachineSeen';
const TOTAL_MS = 4600;

type Phase = 'idle' | 'playing' | 'leaving';

const YEARS = ['2026', '1999', '2087', '1977', '2041', '1985', '2013', '2061'];

/** Звёздное поле: одна canvas-сцена вместо десятков DOM-узлов. */
function WarpField({ running }: { running: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !running) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);

    interface Star {
      sx: number;
      sy: number;
      z: number;
      tone: number;
    }

    let width = 0;
    let height = 0;
    let raf = 0;
    let last = performance.now();
    const start = last;
    const stars: Star[] = [];

    const spawn = (deep = false): Star => ({
      sx: (Math.random() * 2 - 1) * 1.35,
      sy: (Math.random() * 2 - 1) * 1.35,
      z: deep ? 0.35 + Math.random() * 1.25 : 1.45,
      tone: Math.random(),
    });

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const count = Math.min(190, Math.max(90, Math.round((width * height) / 9200)));
    for (let index = 0; index < count; index += 1) stars.push(spawn(true));

    const tone = (value: number): string => {
      if (value > 0.94) return '255, 214, 160';
      if (value > 0.76) return '185, 166, 255';
      if (value > 0.5) return '159, 232, 255';
      return '244, 241, 255';
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const elapsed = (now - start) / 1000;

      // Разгон до 2.2 с, короткий «прыжок» и мягкое торможение.
      const ramp = Math.min(1, elapsed / 2.1);
      const speed = reduced ? 0.35 : 0.32 + ramp * ramp * 2.5;
      const stretch = 1.8 + ramp * 7;

      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';
      const cx = width / 2;
      const cy = height * 0.46;
      const fov = Math.min(width, height) * 0.62;

      for (const star of stars) {
        star.z -= speed * dt;
        if (star.z <= 0.09) {
          Object.assign(star, spawn());
          star.z = 1.45;
          continue;
        }

        const k = fov / star.z;
        const x = cx + star.sx * k;
        const y = cy + star.sy * k;

        if (x < -40 || x > width + 40 || y < -40 || y > height + 40) {
          if (star.z < 0.22) {
            Object.assign(star, spawn());
          }
          continue;
        }

        const depth = Math.min(1, (1.45 - star.z) * 1.15);
        const alpha = Math.min(0.95, depth * 0.8 + 0.08);
        const size = Math.max(0.5, depth * 2.1);
        const rgb = tone(star.tone);

        if (stretch > 2.4 && depth > 0.35) {
          // На разгоне звезда превращается в линию к центру.
          const tail = stretch * depth * 12;
          const angle = Math.atan2(y - cy, x - cx);
          const tx = x - Math.cos(angle) * tail;
          const ty = y - Math.sin(angle) * tail;
          ctx.strokeStyle = `rgba(${rgb}, ${alpha * 0.7})`;
          ctx.lineWidth = size;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(x, y);
          ctx.stroke();
        } else {
          ctx.fillStyle = `rgba(${rgb}, ${alpha})`;
          ctx.beginPath();
          ctx.arc(x, y, size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalCompositeOperation = 'source-over';
      raf = window.requestAnimationFrame(frame);
    };

    if (reduced) {
      // Один статичный кадр — без бесконечного цикла.
      const still = (now: number) => frame(now);
      still(start);
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      return () => {
        // ничего не крутится
      };
    }

    raf = window.requestAnimationFrame(frame);
    window.addEventListener('resize', resize);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [running]);

  return <canvas ref={canvasRef} className="time-machine__warp" aria-hidden="true" />;
}

export function TimeMachine({ active = true }: { active?: boolean }) {
  const [phase, setPhase] = useState<Phase>(() => {
    if (typeof window === 'undefined' || !active) return 'idle';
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
  // Гость открыл главную позже (например, после /login) — сцена всё ещё не видела.
  useEffect(() => {
    if (!active) return;
    if (window.sessionStorage.getItem(SESSION_KEY)) return;
    // oxlint-disable-next-line react/set-state-in-effect -- запуск по входу на главную
    setPhase((current) => (current === 'idle' ? 'playing' : current));
  }, [active]);

  const [year, setYear] = useState('2026');
  const [phaseLabel, setPhaseLabel] = useState(0);
  const timerRef = useRef<number | undefined>(undefined);
  const orbitId = useId();
  const gradientId = useId();

  const finish = useCallback((markSeen: boolean) => {
    window.clearTimeout(timerRef.current);
    if (markSeen) window.sessionStorage.setItem(SESSION_KEY, '1');
    setPhase((current) => (current === 'playing' ? 'leaving' : current));
    timerRef.current = window.setTimeout(() => setPhase('idle'), 720);
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const total = reduced ? 1400 : TOTAL_MS;

    // oxlint-disable-next-line react/set-state-in-effect -- сброс сцены при повторном запуске
    setYear('2026');
    setPhaseLabel(0);


    const yearTimer = window.setInterval(() => {
      setYear(YEARS[Math.floor(Math.random() * YEARS.length)]);
    }, 110);

    const jumpTimer = window.setTimeout(() => {
      window.clearInterval(yearTimer);
      setYear('2026');
      setPhaseLabel(1);
    }, reduced ? 500 : 2200);

    const arriveTimer = window.setTimeout(() => setPhaseLabel(2), reduced ? 900 : 2700);
    timerRef.current = window.setTimeout(() => finish(true), total);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') finish(true);
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.clearInterval(yearTimer);
      window.clearTimeout(jumpTimer);
      window.clearTimeout(arriveTimer);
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
        <div className="time-machine__nebula time-machine__nebula--far" />
        <div className="time-machine__nebula time-machine__nebula--mid" />

        <WarpField running={phase === 'playing'} />

        <div className="time-machine__horizon" />

        <div className="time-machine__dial">
          <span className="time-machine__ring time-machine__ring--outer" />
          <span className="time-machine__ring time-machine__ring--middle" />
          <span className="time-machine__ring time-machine__ring--inner" />
          <span className="time-machine__ticks" />
          <span className="time-machine__sweep" />
        </div>

        <div className="time-machine__planet">
          <svg className="time-machine__planet-svg" viewBox="0 0 240 240" focusable="false">
            <defs>
              <linearGradient id={gradientId} x1="66" y1="58" x2="186" y2="196" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#f0e7ff" />
                <stop offset="0.42" stopColor="#b18dff" />
                <stop offset="1" stopColor="#3f2585" />
              </linearGradient>
              <radialGradient id={`${gradientId}-night`} cx="0.74" cy="0.68" r="0.7">
                <stop offset="0" stopColor="#1b0f45" stopOpacity="0" />
                <stop offset="0.72" stopColor="#1b0f45" stopOpacity="0.15" />
                <stop offset="1" stopColor="#120a30" stopOpacity="0.72" />
              </radialGradient>
            </defs>

            <ellipse cx="120" cy="120" rx="112" ry="33" transform="rotate(-17 120 120)" fill="none" stroke="#8b6dff" strokeWidth="2.6" strokeOpacity="0.62" />
            <ellipse cx="120" cy="120" rx="96" ry="27" transform="rotate(-17 120 120)" fill="none" stroke="#63e6ff" strokeWidth="1.4" strokeOpacity="0.5" />
            <circle cx="120" cy="120" r="57" fill={`url(#${gradientId})`} />
            <circle cx="120" cy="120" r="57" fill={`url(#${gradientId}-night)`} />
            <ellipse cx="120" cy="120" rx="112" ry="33" transform="rotate(-17 120 120)" fill="none" stroke="#e6dcff" strokeWidth="2.6" strokeOpacity="0.92" strokeDasharray="168 240" />
            <path d="M80 88a57 57 0 0 1 38-20" fill="none" stroke="#f7f3ff" strokeOpacity="0.72" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>

        <div className="time-machine__vignette" />
        <div className="time-machine__flash" />
      </div>

      <header className="time-machine__hud">
        <span className="time-machine__hud-left">
          <span className="time-machine__hud-dot" />
          орбитальная станция · вход
        </span>
        <span className="time-machine__hud-right">машина времени / v2.6</span>
      </header>

      <div className="time-machine__content">
        <p className="time-machine__eyebrow">
          <span className="time-machine__eyebrow-line" />
          машина времени
          <span className="time-machine__eyebrow-line" />
        </p>

        <p className={phaseLabel >= 1 ? 'time-machine__year time-machine__year--locked' : 'time-machine__year'}>
          {year}
        </p>

        <h1 className="time-machine__title">
          <svg className="time-machine__orbit" viewBox="0 0 480 120" aria-hidden="true" focusable="false">
            <defs>
              <linearGradient id={orbitId} x1="0" y1="0" x2="480" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#63e6ff" stopOpacity="0" />
                <stop offset="0.5" stopColor="#b9a6ff" stopOpacity="0.9" />
                <stop offset="1" stopColor="#63e6ff" stopOpacity="0" />
              </linearGradient>
            </defs>
            <ellipse cx="240" cy="60" rx="232" ry="44" fill="none" stroke={`url(#${orbitId})`} strokeWidth="1.4" />
          </svg>
          <span className="time-machine__title-text">
            space<span className="time-machine__title-accent">Hack</span>
          </span>
        </h1>

        <p className="time-machine__caption">Собираем обломки орбиты в одну ленту</p>
      </div>

      <footer className="time-machine__footer">
        <div className="time-machine__rail" aria-hidden="true">
          <span className="time-machine__rail-fill" />
        </div>
        <div className="time-machine__steps" aria-hidden="true">
          <span className={phaseLabel === 0 ? 'time-machine__step time-machine__step--active' : 'time-machine__step'}>
            разгон
          </span>
          <span className={phaseLabel === 1 ? 'time-machine__step time-machine__step--active' : 'time-machine__step'}>
            прыжок
          </span>
          <span className={phaseLabel === 2 ? 'time-machine__step time-machine__step--active' : 'time-machine__step'}>
            прибытие
          </span>
        </div>
      </footer>

      <button type="button" className="time-machine__skip" onClick={() => finish(true)}>
        Пропустить
        <span className="time-machine__skip-key">esc</span>
      </button>
    </div>
  );
}
