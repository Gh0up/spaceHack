import { Link } from 'react-router-dom';
import './brand.css';

interface BrandProps {
  /** Если передан — логотип становится ссылкой. */
  to?: string;
  compact?: boolean;
}

/** Знак — плоская графика из палитры: орбита, планета, точка-спутник. */
export function Brand({ to, compact }: BrandProps) {
  const content = (
    <>
      <svg className="brand__mark" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <ellipse
          cx="24"
          cy="24"
          rx="21"
          ry="7.4"
          transform="rotate(-18 24 24)"
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="1.6"
        />
        <circle cx="24" cy="24" r="10.6" fill="var(--color-ink)" />
        <path
          d="M17.8 16.4a10.6 10.6 0 0 1 8.4-2.6"
          fill="none"
          stroke="var(--color-paper)"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="39.4" cy="12.6" r="1.8" fill="var(--color-accent)" />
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