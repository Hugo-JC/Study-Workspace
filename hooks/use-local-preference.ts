'use client';

import { useCallback, useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => { listeners.delete(listener); window.removeEventListener('storage', listener); };
}

/** A small string preference persisted in localStorage (view modes, sort order). */
export function useLocalPreference<T extends string>(key: string, fallback: T, allowed: readonly T[]): [T, (value: T) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => {
      const stored = localStorage.getItem(key) as T | null;
      return stored && allowed.includes(stored) ? stored : fallback;
    },
    () => fallback,
  );
  const set = useCallback((next: T) => {
    try { localStorage.setItem(key, next); } catch { /* storage unavailable */ }
    listeners.forEach((listener) => listener());
  }, [key]);
  return [value, set];
}
