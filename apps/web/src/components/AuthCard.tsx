import { useId, type ReactNode } from 'react';
import './auth-card.css';

interface AuthCardProps {
  corner?: ReactNode;
  eyebrow?: string;
  title: string;
  lead?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthCard({ corner, eyebrow, title, lead, children, footer }: AuthCardProps) {
  const titleId = useId();

  return (
    <section className="auth-card" aria-labelledby={titleId}>
      {corner && <div className="auth-card__corner">{corner}</div>}

      <header className="auth-card__head">
        {eyebrow && <p className="auth-card__eyebrow">{eyebrow}</p>}
        <h1 className="auth-card__title" id={titleId}>{title}</h1>
        {lead && <p className="auth-card__lead">{lead}</p>}
      </header>

      <div className="auth-card__body">{children}</div>

      {footer && <footer className="auth-card__footer">{footer}</footer>}
    </section>
  );
}
