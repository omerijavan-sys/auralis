'use client';
import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/env';

let client: SupabaseClient | null = null;

/** One browser client for the whole app (shares the Realtime socket for Listen Together). */
export function supabaseBrowser(): SupabaseClient {
  if (!client) client = createBrowserClient(SUPABASE_URL || 'https://example.supabase.co', SUPABASE_ANON_KEY || 'public-anon-key');
  return client;
}
