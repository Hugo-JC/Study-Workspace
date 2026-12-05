'use client';

import { useEffect } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { useWorkspaceStore } from '@/stores/workspace-store';

export const accountKey = 'authenticated-account';

async function loadAccount(): Promise<User | null> {
  const client = createClient();
  if (!client) return null;
  const { data: { user } } = await client.auth.getUser();
  return user;
}

export function accountDisplayName(user: User | null | undefined, fallback = 'Estudante') {
  if (!user) return fallback;
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const name = (meta?.display_name || meta?.full_name || meta?.name) as string | undefined;
  return name?.trim() || user.email?.split('@')[0] || fallback;
}

/** Current Supabase account (null when signed out or in local mode). */
export function useAccount() {
  return useSWR(accountKey, loadAccount, { revalidateOnFocus: true, dedupingInterval: 5000 });
}

/** Resolved name + email for the UI, whether the workspace runs with Supabase or locally. */
export function useIdentity() {
  const { data: account, isLoading } = useAccount();
  const profile = useWorkspaceStore((s) => s.data.profile);
  return {
    account: account ?? null,
    isLoading,
    name: account ? accountDisplayName(account, profile.display_name) : profile.display_name,
    email: account ? account.email || profile.email : profile.email,
  };
}

/**
 * Mounted once at the root: keeps the SWR account cache and the local workspace
 * profile in sync with Supabase auth events (sign in, sign up, profile updates).
 */
export function AccountSync() {
  const { mutate } = useSWRConfig();
  const syncProfile = useWorkspaceStore((s) => s.syncProfile);
  const hydrated = useWorkspaceStore((s) => s.hydrated);
  const { data: account } = useAccount();

  useEffect(() => {
    const client = createClient();
    if (!client) return;
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      void mutate(accountKey, session?.user ?? null, { revalidate: false });
    });
    return () => subscription.unsubscribe();
  }, [mutate]);

  useEffect(() => {
    if (!hydrated || !account) return;
    syncProfile({ display_name: accountDisplayName(account), email: account.email || '' });
  }, [account, hydrated, syncProfile]);

  return null;
}
