import { createLocalDuo } from './local';
import { createSupabaseDuo } from './supabase';
import type { Duo } from './types';

/** Uses the shared Supabase kitchen when the build has its settings, otherwise practice mode. */
export function createDuo(): Duo {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  const vapid = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) || undefined;
  if (url && key) return createSupabaseDuo(url, key, vapid);
  return createLocalDuo();
}
