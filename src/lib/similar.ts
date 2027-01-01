import type { Track } from './types';
import { artistByHandle, searchTracks, trending } from './audius';
import { listOriginals } from './originals';
import { fits, pick, styleOfTrack, styleTracks, AUDIUS_GENRES } from './match';
import { aiNext } from './ai';

const same = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
const none = () => [] as Track[];

/** Higher is closer: same genre and mood first, then the same artist. */
export function closeness(seed: Track, t: Track): number {
  return (same(seed.genre, t.genre) ? 3 : 0) + (same(seed.mood, t.mood) ? 2 : 0) + (same(seed.artistHandle, t.artistHandle) ? 1.5 : 0)
    + Math.min(1, Math.log10(1 + (t.plays ?? 0)) / 6);
}

/** Songs like this one: its style, its genre and mood, its artist, and what Aurora AI suggests should follow it. */
export async function similarTracks(seed: Track, exclude: Set<string>, n = 15): Promise<Track[]> {
  const style = styleOfTrack(seed);
  const genre = seed.genre && AUDIUS_GENRES.includes(seed.genre) ? seed.genre : undefined;
  const ai = aiNext(seed).then((qs) => Promise.all(qs.slice(0, 3).map((q) => searchTracks(q, { limit: 20 }).catch(none)))).then((l) => l.flat()).catch(none);
  const [inStyle, byGenre, chart, artist, hinted] = await Promise.all([
    style ? styleTracks(style, 40, exclude).catch(none) : none(),
    genre ? searchTracks('', { genre, mood: seed.mood ?? undefined, limit: 30, offset: Math.floor(Math.random() * 3) * 10 }).catch(none) : none(),
    genre ? trending({ genre, time: 'month', limit: 30 }).catch(none) : none(),
    seed.source === 'audius'
      ? artistByHandle(seed.artistHandle).then((d) => d?.tracks.slice(0, 8) ?? []).catch(none)
      : listOriginals({ order: 'hot', limit: 40 }).catch(none),
    // the AI is a bonus: never keep the listener waiting for it
    Promise.race([ai, new Promise<Track[]>((ok) => setTimeout(() => ok([]), 5000))]),
  ]);
  // Anything outside the song's style is dropped, so a worship song is never followed by a rap track.
  const ok = (t: Track, searched: boolean) => t.key !== seed.key && (!style || fits(style, t, searched) > 0 || t.artistHandle === seed.artistHandle);
  const scored = [
    ...inStyle.map((t) => ({ t, score: closeness(seed, t) + 2 })),
    ...hinted.filter((t) => ok(t, true)).map((t) => ({ t, score: closeness(seed, t) + 2.5 })),
    ...[...byGenre, ...chart, ...artist].filter((t) => ok(t, false)).map((t) => ({ t, score: closeness(seed, t) + 1 })),
  ];
  return pick(scored, n, new Set(exclude).add(seed.key));
}
