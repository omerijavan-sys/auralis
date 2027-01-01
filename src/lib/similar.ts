import type { Track } from './types';
import { artistByHandle, searchTracks, trending } from './audius';
import { listOriginals } from './originals';

const same = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** Higher is closer: same genre and mood first, then the same artist, with a little chance so it isn't the same every time. */
export function closeness(seed: Track, t: Track, chance = Math.random()): number {
  return (same(seed.genre, t.genre) ? 4 : 0) + (same(seed.mood, t.mood) ? 2.5 : 0) + (same(seed.artistHandle, t.artistHandle) ? 2 : 0)
    + Math.min(1, Math.log10(1 + (t.plays ?? 0)) / 6) + chance * 1.5;
}

/** Best matches, at most two songs per artist. */
export function rank(seed: Track, pool: Track[], exclude: Set<string>, n: number): Track[] {
  const seen = new Set(exclude).add(seed.key);
  const scored = pool.filter((t) => (seen.has(t.key) ? false : (seen.add(t.key), true)))
    .map((t) => ({ t, s: closeness(seed, t) })).sort((a, b) => b.s - a.s);
  const per = new Map<string, number>();
  const out: Track[] = [];
  for (const { t } of scored) {
    const c = per.get(t.artistHandle) ?? 0;
    if (c >= 2) continue;
    per.set(t.artistHandle, c + 1);
    out.push(t);
    if (out.length >= n) break;
  }
  return out;
}

/** Songs like this one, from Audius and Auralis Originals. */
export async function similarTracks(seed: Track, exclude: Set<string>, n = 15): Promise<Track[]> {
  const genre = seed.genre ?? undefined;
  const none = () => [] as Track[];
  const lists = await Promise.all([
    genre && seed.mood ? searchTracks('', { genre, mood: seed.mood, limit: 30 }).catch(none) : [],
    genre ? searchTracks('', { genre, limit: 30, offset: Math.floor(Math.random() * 3) * 10 }).catch(none) : [],
    genre ? trending({ genre, time: 'month', limit: 30 }).catch(none) : [],
    seed.source === 'audius'
      ? artistByHandle(seed.artistHandle).then((d) => d?.tracks.slice(0, 10) ?? []).catch(none)
      : listOriginals({ order: 'hot', limit: 40 }).catch(none),
  ]);
  let out = rank(seed, lists.flat(), exclude, n);
  if (out.length < 5) out = rank(seed, [...lists.flat(), ...(await trending({ time: 'week', limit: 40 }).catch(none))], exclude, n);
  return out;
}
