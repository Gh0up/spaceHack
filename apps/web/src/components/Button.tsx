import type { ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from './Icon';
import './button.css';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'ghost' | 'quiet' | 'link';
  size?: 'sm' | 'md' | 'lg';
  wide?: boolean;
  loading?: boolean;
  icon?: IconName;
  iconSide?: 'left' | 'right';
}

export function Button({
  variant = 'primary',
  size = 'md',
  wide = false,
  loading = false,
  icon,
  iconSide = 'right',
  children,
  className,
  disabled,
  ...rest
}: ButtonProps) {
  const classes = [
    'button',
    `button--${variant}`,
    `button--${size}`,
    wide ? 'button--wide' : '',
    loading ? 'button--loading' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {!loading && icon && iconSide === 'left' && <Icon name={icon} size={18} />}
      <span className="button__label">{children}</span>
      {loading && <span className="button__spinner" aria-hidden="true" />}
      {!loading && icon && iconSide === 'right' && <Icon name={icon} size={18} />}
    </button>
  );
}
