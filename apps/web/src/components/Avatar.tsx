import type { SocialUser } from '../logic/socialTypes';
import './avatar.css';

interface AvatarProps {
  user: Pick<SocialUser, 'name' | 'username' | 'tint'>;
  size?: number;
  className?: string;
}

const initialsOf = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');

/** Аватар без фотографий: градиент по оттенку пользователя + инициалы. */
export function Avatar({ user, size = 40, className }: AvatarProps) {
  return (
    <span
      className={['avatar', `avatar--${user.tint}`, className ?? ''].filter(Boolean).join(' ')}
      style={{ ['--avatar-size' as string]: `${size}px` }}
      aria-hidden="true"
    >
      <span className="avatar__initials">{initialsOf(user.name)}</span>
    </span>
  );
}
