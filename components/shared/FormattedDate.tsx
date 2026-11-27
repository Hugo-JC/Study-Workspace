'use client';

import { useSyncExternalStore } from 'react';
import { format } from 'date-fns';
import { pt } from 'date-fns/locale';

const emptySubscribe = () => () => {};

export function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

/**
 * Renders a localized date string deterministically during SSR (UTC wall-clock)
 * and switches cleanly to the user's browser timezone after hydration.
 */
export function FormattedDate({
  date,
  pattern,
}: {
  date: string | number | Date;
  pattern: string;
}) {
  const isClient = useIsClient();
  const parsed = date instanceof Date ? date : new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  const target = isClient
    ? parsed
    : new Date(
        parsed.getUTCFullYear(),
        parsed.getUTCMonth(),
        parsed.getUTCDate(),
        parsed.getUTCHours(),
        parsed.getUTCMinutes(),
        parsed.getUTCSeconds()
      );

  return <>{format(target, pattern, { locale: pt })}</>;
}
