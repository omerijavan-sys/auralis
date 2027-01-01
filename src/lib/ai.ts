import { SUPABASE_ANON_KEY, SUPABASE_URL, DEMO, hasSupabase } from './env';
import type { Track } from './types';

/** Aurora AI (edge function auralis-dj). Every caller carries on without it if it can't answer. */
export async function aurora<T>(body: Record<string, unknown>, ms = 12000): Promise<T | null> {
  if (DEMO || !hasSupabase() || (typeof navigator !== 'undefined' && !navigator.onLine)) return null;
  try {
    const r = await fetch(`${SUPABASE_URL}/functions/v1/auralis-dj`, {
      method: 'POST', signal: AbortSignal.timeout(ms),
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY },
      body: JSON.stringify(body),
    });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 5) : []);

/** Related words to search for: "sad songs for rain" → heartbreak, slow rnb, ... */
export async function aiSearch(q: string): Promise<string[]> {
  const r = await aurora<{ queries?: unknown }>({ mode: 'search', q });
  return strings(r?.queries);
}

const nextMemo = new Map<string, string[]>();
/** What should follow this song. */
export async function aiNext(t: Track): Promise<string[]> {
  const known = nextMemo.get(t.key);
  if (known) return known;
  const r = await aurora<{ queries?: unknown }>({ mode: 'next', song: { title: t.title, artist: t.artist, genre: t.genre, mood: t.mood, tags: t.tags } }, 8000);
  const out = strings(r?.queries);
  if (out.length) nextMemo.set(t.key, out);
  return out;
}
