import { formatRelative } from './format';

// Старое имя оставлено для совместимости: экраны берут общий форматтер.
export { formatRelative };

export function formatDate(iso: string): string {
  return formatRelative(iso);
}
