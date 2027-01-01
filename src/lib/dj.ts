import type { Track } from './types';
import { SUPABASE_ANON_KEY, SUPABASE_URL, hasSupabase } from './env';
import { searchTracks, trending } from './audius';
import { listOriginals } from './originals';

export interface DjSearch { query?: string; genre?: string; mood?: string }
export interface DjPlan { say: string; searches: DjSearch[]; ai: boolean }

/** Asks Aurora AI (edge function auralis-dj) what to play. If it can't answer, the DJ picks from the listener's own taste. */
export async function djPlan(input: { request: string; history: string[]; taste: string[]; set: number; hour: number }): Promise<DjPlan> {
  if (hasSupabase()) {
    try {
      const r = await fetch(`${SUPABASE_URL}/functions/v1/auralis-dj`, {
        method: 'POST', signal: AbortSignal.timeout(15000),
        headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY },
        body: JSON.stringify(input),
      });
      const j = (await r.json()) as { say?: string; searches?: DjSearch[] };
      if (r.ok && j.say && j.searches?.length) return { say: j.say, searches: j.searches, ai: true };
    } catch {
      /* fall back below */
    }
  }
  const words = input.request.trim();
  const searches: DjSearch[] = words ? [{ query: words }] : [...input.taste.slice(0, 3).map((genre) => ({ genre })), { query: 'afrobeats' }];
  return { say: 'Aurora AI is off air for a moment, so I’m mixing this one from your own taste.', searches, ai: false };
}

const shuffle = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Real songs for a plan, mixed so no artist takes over. */
export async function djTracks(plan: DjPlan, seen: Set<string>, n = 10): Promise<Track[]> {
  const lists = await Promise.all(plan.searches.slice(0, 5).map(async (s) => {
    let list = await searchTracks(s.query ?? '', { genre: s.genre, mood: s.mood, limit: 25 }).catch(() => []);
    if (list.length < 3 && s.genre) list = await trending({ genre: s.genre, time: 'month', limit: 25 }).catch(() => []);
    return shuffle(list);
  }));
  const originals = (await listOriginals({ order: 'new', limit: 20 }).catch(() => []))
    .filter((o) => plan.searches.some((s) => s.genre && o.genre?.toLowerCase() === s.genre.toLowerCase()));
  lists.unshift(shuffle(originals).slice(0, 2));
  const out: Track[] = [];
  const artists = new Map<string, number>();
  for (let i = 0; out.length < n && lists.some((l) => i < l.length); i++) {
    for (const l of lists) {
      const t = l[i];
      if (!t || out.length >= n || seen.has(t.key) || (artists.get(t.artist) ?? 0) >= 2) continue;
      seen.add(t.key);
      artists.set(t.artist, (artists.get(t.artist) ?? 0) + 1);
      out.push(t);
    }
  }
  if (!out.length) out.push(...shuffle(await trending({ time: 'week', limit: 30 }).catch(() => [])).slice(0, n));
  return out;
}
