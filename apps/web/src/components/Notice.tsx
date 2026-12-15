import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';
import './notice.css';

type NoticeTone = 'info' | 'danger' | 'success';

interface NoticeProps {
  tone?: NoticeTone;
  icon?: IconName;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
}

const defaultIcon: Record<NoticeTone, IconName> = {
  info: 'sparkles',
  danger: 'shield',
  success: 'check',
};

export function Notice({ tone = 'info', icon, title, children, action }: NoticeProps) {
  return (
    <div className={`notice notice--${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <span className="notice__icon" aria-hidden="true">
        <Icon name={icon ?? defaultIcon[tone]} size={17} />
      </span>
      <div className="notice__text">
        {title && <p className="notice__title">{title}</p>}
        {children && <div className="notice__body">{children}</div>}
        {action && <div className="notice__action">{action}</div>}
      </div>
    </div>
  );
}
