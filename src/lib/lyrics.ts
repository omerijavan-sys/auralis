import type { Track } from './types';

/** Lyrics from LRCLIB (lrclib.net), a free community library. Many independent songs aren't in it. */
export interface LyricLine { t: number; line: string }
export interface Lyrics { synced: LyricLine[] | null; plain: string | null; instrumental?: boolean }

interface Row { trackName: string; artistName: string; duration: number; instrumental?: boolean; plainLyrics?: string | null; syncedLyrics?: string | null }

const norm = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[([{].*?[)\]}]/g, ' ').replace(/\b(feat|ft)\b.*$/, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function parseLrc(text: string): LyricLine[] {
  const out: LyricLine[] = [];
  for (const raw of text.split('\n')) {
    const stamps = [...raw.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    const line = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of stamps) out.push({ t: Number(m[1]) * 60 + Number(m[2]), line });
  }
  return out.sort((a, b) => a.t - b.t);
}

/** The best match, or null. Wrong words are worse than none, so title and artist must both agree. */
export function pickLyrics(rows: Row[], track: Pick<Track, 'title' | 'artist' | 'duration'>): Lyrics | null {
  const title = norm(track.title), artist = norm(track.artist);
  if (!title || !artist) return null;
  const same = rows.filter((r) => {
    const t = norm(r.trackName), a = norm(r.artistName);
    return t === title && !!a && (a === artist || ` ${a} `.includes(` ${artist} `) || ` ${artist} `.includes(` ${a} `));
  });
  const off = (r: Row) => (track.duration ? Math.abs(r.duration - track.duration) : 0);
  same.sort((x, y) => off(x) - off(y));
  const timed = same.find((r) => r.syncedLyrics && off(r) <= 4);
  if (timed) return { synced: parseLrc(timed.syncedLyrics!), plain: timed.plainLyrics ?? null };
  const words = same.find((r) => r.plainLyrics && off(r) <= 20);
  if (words) return { synced: null, plain: words.plainLyrics! };
  return same.some((r) => r.instrumental && off(r) <= 4) ? { synced: null, plain: null, instrumental: true } : null;
}

const memo = new Map<string, Promise<Lyrics | null>>();

export function fetchLyrics(track: Track): Promise<Lyrics | null> {
  let p = memo.get(track.key);
  if (!p) {
    const q = new URLSearchParams({ track_name: norm(track.title), artist_name: track.artist });
    p = fetch(`https://lrclib.net/api/search?${q}`, { signal: AbortSignal.timeout(12000) })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((rows: Row[]) => pickLyrics(rows, track));
    memo.set(track.key, p);
    p.catch(() => memo.delete(track.key));
  }
  return p;
}
