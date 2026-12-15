import { useId } from 'react';
import { Link } from 'react-router-dom';
import './brand.css';

interface BrandProps {
  /** Если передан — логотип становится ссылкой. */
  to?: string;
  compact?: boolean;
}

export function Brand({ to, compact }: BrandProps) {
  const gradientId = useId();

  const content = (
    <>
      <svg className="brand__mark" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={gradientId} x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#d9c9ff" />
            <stop offset="0.55" stopColor="#8b6dff" />
            <stop offset="1" stopColor="#4f7cff" />
          </linearGradient>
        </defs>
        <ellipse
          cx="24"
          cy="24"
          rx="21"
          ry="7.4"
          transform="rotate(-18 24 24)"
          fill="none"
          stroke="#63e6ff"
          strokeOpacity="0.75"
          strokeWidth="1.6"
        />
        <circle cx="24" cy="24" r="10.6" fill={`url(#${gradientId})`} />
        <path
          d="M17.8 16.4a10.6 10.6 0 0 1 8.4-2.6"
          fill="none"
          stroke="#f4f1ff"
          strokeOpacity="0.85"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="39.4" cy="12.6" r="1.5" fill="#63e6ff" />
      </svg>
      <span className={compact ? 'brand__name brand__name--compact' : 'brand__name'}>
        space<span className="brand__name-accent">Hack</span>
      </span>
    </>
  );

  if (to) {
    return (
      <Link to={to} className="brand" aria-label="spaceHack — на главную">
        {content}
      </Link>
    );
  }

  return <span className="brand">{content}</span>;
}
