import type { Track } from './types';
import { searchTracks } from './audius';
import { AUDIUS_GENRES, pick, styleById, styleOfWords, styleTracks, type Style } from './match';
import { playedRecently } from './played';
import { aurora } from './ai';

export interface DjSearch { query?: string; genre?: string; mood?: string }
export interface DjPlan { say: string; searches: DjSearch[]; style: Style | null; ai: boolean }

/** Asks Aurora AI what to play. If it can't answer, the DJ picks from the listener's own taste. */
export async function djPlan(input: { request: string; history: string[]; taste: string[]; set: number; hour: number }): Promise<DjPlan> {
  // A named style ("Sunday gospel", "amapiano") is decided here, so the whole set stays in it.
  const asked = styleOfWords(input.request);
  const j = await aurora<{ say?: string; searches?: DjSearch[]; style?: string }>(input, 15000);
  if (j?.say && j.searches?.length) return { say: j.say, searches: j.searches, style: asked ?? (input.request ? styleById(j.style) : null), ai: true };
  const words = input.request.trim();
  const searches: DjSearch[] = words ? [{ query: words }] : [...input.taste.slice(0, 3).map((genre) => ({ genre })), { query: 'afrobeats' }];
  return { say: 'Aurora AI is off air for a moment, so I’m mixing this one from your own taste.', searches, style: asked, ai: false };
}

/** Real songs for a plan: all one style when one was asked for, and nothing heard lately. */
export async function djTracks(plan: DjPlan, seen: Set<string>, n = 10): Promise<Track[]> {
  const exclude = new Set(seen);
  let out: Track[];
  if (plan.style) {
    out = await styleTracks(plan.style, n, exclude);
  } else {
    const lists = await Promise.all(plan.searches.slice(0, 4).map(async (s) => {
      const style = styleOfWords(`${s.genre ?? ''} ${s.query ?? ''}`);
      if (style) return styleTracks(style, n, exclude).catch(() => [] as Track[]);
      const genre = s.genre && AUDIUS_GENRES.includes(s.genre) ? s.genre : undefined;
      const offset = Math.floor(Math.random() * 3) * 20;
      let list = await searchTracks(s.query ?? '', { genre, mood: s.mood, limit: 30, offset }).catch(() => [] as Track[]);
      if (list.length < 5) list = await searchTracks(s.query ?? '', { genre, limit: 30 }).catch(() => [] as Track[]);
      return list;
    }));
    // take turns between the searches, so the set has the whole request in it
    const scored = lists.flatMap((l) => l.map((t, i) => ({ t, score: 3 - Math.min(3, i / 8) })));
    out = pick(scored, n, new Set([...exclude, ...playedRecently(60)]));
  }
  out.forEach((t) => seen.add(t.key));
  return out;
}
