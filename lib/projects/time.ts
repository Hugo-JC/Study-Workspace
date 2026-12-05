import { formatDistanceToNowStrict, format } from 'date-fns';
import { pt } from 'date-fns/locale';

export function timeAgo(date: string | Date) {
  const parsed = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return '';
  if (Date.now() - parsed.getTime() < 45_000) return 'agora mesmo';
  return `há ${formatDistanceToNowStrict(parsed, { locale: pt })}`;
}

export function fullDate(date: string | Date) {
  const parsed = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return '';
  return format(parsed, "d 'de' MMMM yyyy, HH:mm", { locale: pt });
}
