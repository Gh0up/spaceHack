import { useEffect, useState } from 'react';
import { pickIntroVariant, type IntroVariant } from '../config/introMedia';

/**
 * Выбирает набор видео под текущий вьюпорт и переключает его при повороте
 * планшета/телефона или ресайзе окна (важно для фолдов и альбомного режима).
 */
export function useIntroVariant(): IntroVariant {
  const [variant, setVariant] = useState<IntroVariant>(() => pickIntroVariant(window.innerWidth, window.innerHeight));

  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      setVariant((current) => {
        const next = pickIntroVariant(window.innerWidth, window.innerHeight);
        return next.key === current.key ? current : next;
      });
    };

    const schedule = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(update);
    };

    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    window.visualViewport?.addEventListener('resize', schedule);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('orientationchange', schedule);
      window.visualViewport?.removeEventListener('resize', schedule);
    };
  }, []);

  return variant;
}
