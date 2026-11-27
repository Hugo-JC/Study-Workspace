'use client';

import { useEffect } from 'react';
import { useWorkspaceStore } from '@/stores/workspace-store';

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const hydrate = useWorkspaceStore((s) => s.hydrate);
  const hydrated = useWorkspaceStore((s) => s.hydrated);
  const theme = useWorkspaceStore((s) => s.data.settings.theme);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (hydrated) {
      document.documentElement.dataset.hydrated = 'true';
    }
  }, [hydrated]);

  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = (mode: 'dark' | 'light') => {
      if (mode === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    };

    if (theme === 'system') {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      applyTheme(mql.matches ? 'dark' : 'light');
      const onChange = (e: MediaQueryListEvent) =>
        applyTheme(e.matches ? 'dark' : 'light');
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    }

    applyTheme(theme);
  }, [theme]);

  return <>{children}</>;
}
