'use client';

import { useEffect } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import { createClient } from '@/lib/supabase/client';

const accountKey = 'authenticated-account';

export function useAccount() {
  const { mutate } = useSWRConfig();
  const result = useSWR(accountKey, async () => {
    const client = createClient();
    if (!client) return null;
    const { data: { user } } = await client.auth.getUser();
    return user;
  }, { revalidateOnFocus: true });

  useEffect(() => {
    const client = createClient();
    if (!client) return;
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      void mutate(accountKey, session?.user ?? null, { revalidate: false });
    });
    return () => subscription.unsubscribe();
  }, [mutate]);

  return result;
}
