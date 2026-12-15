/**
 * Иконки интерфейса. Все — тонкий штрих (1.6), без заливки,
 * чтобы держать «плоскую» космическую стилистику.
 */

import type { ReactNode } from 'react';

export type IconName =
  | 'mail'
  | 'lock'
  | 'eye'
  | 'eye-off'
  | 'user'
  | 'at'
  | 'arrow-right'
  | 'arrow-left'
  | 'check'
  | 'play'
  | 'pause'
  | 'reverse'
  | 'sparkles'
  | 'feed'
  | 'users'
  | 'cards'
  | 'shield'
  | 'code'
  | 'heart'
  | 'comment'
  | 'send'
  | 'image'
  | 'camera'
  | 'plus'
  | 'search'
  | 'logout'
  | 'download'
  | 'trash'
  | 'settings'
  | 'close';

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
}

const paths: Record<IconName, ReactNode> = {
  mail: (
    <>
      <rect x="2.5" y="4.5" width="19" height="15" rx="3" />
      <path d="m3.5 7 7.4 5.6a2 2 0 0 0 2.2 0L20.5 7" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="10" width="15" height="10.5" rx="3" />
      <path d="M8 10V7.5a4 4 0 0 1 8 0V10" />
      <circle cx="12" cy="15.2" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.6" />
    </>
  ),
  'eye-off': (
    <>
      <path d="M4 4l16 16" />
      <path d="M9.6 5.2A9.9 9.9 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-2.8 3.6" />
      <path d="M6.4 7.3C4 9.2 2.5 12 2.5 12S6 19 12 19a9.6 9.6 0 0 0 4.2-1" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.2" r="3.6" />
      <path d="M4.8 20c.7-3.4 3.5-5.4 7.2-5.4s6.5 2 7.2 5.4" />
    </>
  ),
  at: (
    <>
      <circle cx="12" cy="12" r="3.4" />
      <path d="M15.4 8.6v4.2a2.2 2.2 0 0 0 4.4 0V12a7.8 7.8 0 1 0-3 6.2" />
    </>
  ),
  'arrow-right': (
    <>
      <path d="M4 12h15" />
      <path d="m13.5 6.5 5.6 5.5-5.6 5.5" />
    </>
  ),
  'arrow-left': (
    <>
      <path d="M20 12H5" />
      <path d="M10.5 6.5 4.9 12l5.6 5.5" />
    </>
  ),
  check: <path d="m5 12.5 4.4 4.4L19 6.8" />,
  play: <path d="M8 5.5 18.5 12 8 18.5Z" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="7" y="5.5" width="3.4" height="13" rx="1.4" fill="currentColor" stroke="none" />
      <rect x="13.6" y="5.5" width="3.4" height="13" rx="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  reverse: (
    <>
      <path d="M4 5v5h5" />
      <path d="M4.6 10a8 8 0 1 1-1 6" />
    </>
  ),
  sparkles: (
    <>
      <path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9Z" />
      <path d="M18.5 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z" />
    </>
  ),
  feed: (
    <>
      <path d="M4 5h16" />
      <path d="M4 10h10" />
      <path d="M4 15h16" />
      <path d="M4 20h7" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.5 19c.5-3 2.7-4.7 5.5-4.7s5 1.7 5.5 4.7" />
      <path d="M15.5 6.2a3 3 0 0 1 0 5.6" />
      <path d="M17 14.4c2 .5 3.3 2 3.6 4.1" />
    </>
  ),
  cards: (
    <>
      <rect x="3.5" y="6.5" width="17" height="13" rx="3" />
      <path d="m3.5 10 8.5 5 8.5-5" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.2 19 6v6c0 4.3-3 7.3-7 8.8-4-1.5-7-4.5-7-8.8V6Z" />
      <path d="m8.8 11.8 2.2 2.2 4.4-4.4" />
    </>
  ),
  code: (
    <>
      <path d="m8.5 7.5-5 4.5 5 4.5" />
      <path d="m15.5 7.5 5 4.5-5 4.5" />
      <path d="m13.5 4.5-3 15" />
    </>
  ),
  heart: (
    <path d="M12 20.2 4.9 13a4.3 4.3 0 0 1 0-6.1 4.3 4.3 0 0 1 6.1 0l1 1 1-1a4.3 4.3 0 0 1 6.1 6.1Z" />
  ),
  comment: (
    <>
      <path d="M4 5.5h16v11H9.5L4 20.5Z" />
      <path d="M8 9.5h8" />
      <path d="M8 12.5h5" />
    </>
  ),
  send: (
    <>
      <path d="M3.5 12 20.5 4l-6 16-3-7Z" />
      <path d="m11.5 13 9-9" />
    </>
  ),
  image: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
      <circle cx="9" cy="10" r="1.7" />
      <path d="m4.5 16.5 4.6-4 3.4 3 2.4-2 4.6 4" />
    </>
  ),
  camera: (
    <>
      <path d="M3.5 8.5h3l1.6-2.2h7.8L17.5 8.5h3v10h-17Z" />
      <circle cx="12" cy="13.2" r="3.4" />
    </>
  ),
  plus: (
    <>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </>
  ),
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="6.3" />
      <path d="m15.5 15.5 4.5 4.5" />
    </>
  ),
  logout: (
    <>
      <path d="M14.5 5.5h-8a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h8" />
      <path d="M17 8.5 20.5 12 17 15.5" />
      <path d="M20 12H9.5" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v11" />
      <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
      <path d="M4.5 19.5h15" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3.1" />
      <path d="M19.4 13.6a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V20a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.03H4a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.55-1.1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.08A1.7 1.7 0 0 0 11 5.1V5a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.08A1.7 1.7 0 0 0 21.9 13h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.56 1.03Z" />
    </>
  ),
  close: (
    <>
      <path d="m6 6 12 12" />
      <path d="M18 6 6 18" />
    </>
  ),
  trash: (
    <>
      <path d="M4.5 6.5h15" />
      <path d="M9.5 6.5V4.8h5v1.7" />
      <path d="m6.5 6.5.9 12.2a2 2 0 0 0 2 1.8h5.2a2 2 0 0 0 2-1.8l.9-12.2" />
      <path d="M10.5 10.5v6" />
      <path d="M13.5 10.5v6" />
    </>
  ),
};

export function Icon({ name, size = 18, className }: IconProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths[name]}
    </svg>
  );
}
