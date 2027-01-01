import type { Artist, Playlist, Track } from './types';
import { DEMO } from './env';
import { demoArtist, demoPlaylists, demoSearch, demoTracks } from './demo';

/**
 * Audius: a free, legal, open music catalogue (artists upload and license their own music).
 * API docs: https://docs.audius.org/developers/api
 */
const APP_NAME = 'AURALIS';
const GATEWAY = 'https://api.audius.co';
const FALLBACK_HOSTS = ['https://discoveryprovider.audius.co', 'https://discoveryprovider2.audius.co', 'https://discoveryprovider3.audius.co'];

let hostPromise: Promise<string> | null = null;

async function withTimeout(url: string, ms = 8000, init?: RequestInit): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

/** One healthy discovery node, picked once per page (or server instance). */
export function audiusHost(): Promise<string> {
  if (!hostPromise) {
    hostPromise = (async () => {
      if (typeof window !== 'undefined') {
        const cached = sessionStorage.getItem('auralis.audiusHost');
        if (cached) return cached;
      }
      try {
        const res = await withTimeout(GATEWAY, 5000, { next: { revalidate: 3600 } } as RequestInit);
        const json = (await res.json()) as { data?: string[] };
        const hosts = (json.data ?? []).filter((h) => h.startsWith('https://'));
        const host = hosts.length ? hosts[Math.floor(Math.random() * hosts.length)] : FALLBACK_HOSTS[0];
        if (typeof window !== 'undefined') sessionStorage.setItem('auralis.audiusHost', host);
        return host;
      } catch {
        return FALLBACK_HOSTS[0];
      }
    })();
  }
  return hostPromise;
}

async function api<T>(path: string, params: Record<string, string | number | undefined> = {}, revalidate = 300): Promise<T> {
  const q = new URLSearchParams({ app_name: APP_NAME });
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v));
  const tryHost = async (host: string) => {
    const res = await withTimeout(`${host}/v1${path}?${q}`, 9000, { next: { revalidate } } as RequestInit);
    if (!res.ok) throw new Error(`Audius ${res.status}`);
    return ((await res.json()) as { data: T }).data;
  };
  const host = await audiusHost();
  try {
    return await tryHost(host);
  } catch (e) {
    // The node may be down: drop it and try a known one.
    if (typeof window !== 'undefined') sessionStorage.removeItem('auralis.audiusHost');
    hostPromise = null;
    for (const h of FALLBACK_HOSTS) {
      if (h === host) continue;
      try {
        return await tryHost(h);
      } catch {
        /* next */
      }
    }
    throw e;
  }
}

/* ----------------------------- mapping ----------------------------- */

interface AudiusUser {
  id: string; name: string; handle: string; is_verified?: boolean; bio?: string | null; location?: string | null;
  follower_count?: number; track_count?: number;
  profile_picture?: Record<string, string> | null; cover_photo?: Record<string, string> | null;
}
interface AudiusTrack {
  id: string; title: string; duration: number; genre?: string | null; mood?: string | null;
  play_count?: number; favorite_count?: number; release_date?: string | null; tags?: string | null;
  artwork?: Record<string, string> | null; user: AudiusUser; is_streamable?: boolean;
}
interface AudiusPlaylist {
  id: string; playlist_name: string; description?: string | null; track_count?: number;
  artwork?: Record<string, string> | null; user: AudiusUser;
}

const pic = (a?: Record<string, string> | null, size: '150x150' | '480x480' | '1000x1000' = '480x480') =>
  a?.[size] ?? a?.['480x480'] ?? a?.['150x150'] ?? null;

export function mapTrack(t: AudiusTrack): Track {
  return {
    key: `audius:${t.id}`,
    id: t.id,
    source: 'audius',
    title: t.title,
    artist: t.user?.name ?? 'Unknown',
    artistHandle: t.user?.handle ?? '',
    artistAvatar: pic(t.user?.profile_picture, '150x150'),
    artwork: pic(t.artwork, '480x480'),
    artworkLarge: pic(t.artwork, '1000x1000'),
    duration: t.duration ?? 0,
    genre: t.genre ?? null,
    tags: t.tags ?? null,
    mood: t.mood ?? null,
    plays: t.play_count ?? 0,
    likes: t.favorite_count ?? 0,
    verified: Boolean(t.user?.is_verified),
    releaseDate: t.release_date ?? null,
  };
}

function mapUser(u: AudiusUser): Artist {
  return {
    id: u.id, source: 'audius', name: u.name, handle: u.handle,
    avatar: pic(u.profile_picture, '480x480'),
    cover: u.cover_photo?.['2000x'] ?? u.cover_photo?.['640x'] ?? null,
    bio: u.bio ?? null, followers: u.follower_count ?? 0, tracks: u.track_count ?? 0,
    verified: Boolean(u.is_verified), location: u.location ?? null,
  };
}

function mapPlaylist(p: AudiusPlaylist): Playlist {
  return {
    id: p.id, source: 'audius', title: p.playlist_name, owner: p.user?.name ?? '',
    artwork: pic(p.artwork, '480x480'), description: p.description ?? null, trackCount: p.track_count ?? 0,
  };
}

const playable = (list: AudiusTrack[]) => list.filter((t) => t.is_streamable !== false && t.duration > 20).map(mapTrack);

/* ----------------------------- queries ----------------------------- */

export type TrendTime = 'week' | 'month' | 'year' | 'allTime';

export async function trending(opts: { genre?: string; time?: TrendTime; limit?: number } = {}): Promise<Track[]> {
  if (DEMO) return demoTracks(opts.limit ?? 20, opts.genre ?? 'trend');
  const data = await api<AudiusTrack[]>('/tracks/trending', { genre: opts.genre, time: opts.time ?? 'week', limit: opts.limit ?? 30 });
  return playable(data).slice(0, opts.limit ?? 30);
}

export async function searchTracks(query: string, opts: { genre?: string; mood?: string; limit?: number; offset?: number } = {}): Promise<Track[]> {
  if (DEMO) return demoSearch(query || opts.genre || opts.mood || 'vibe', opts.limit ?? 20);
  const data = await api<AudiusTrack[]>('/tracks/search', {
    query, genre: opts.genre, mood: opts.mood, sort_method: 'popular', limit: opts.limit ?? 30, offset: opts.offset,
  });
  return playable(data);
}

export async function searchArtists(query: string, limit = 12): Promise<Artist[]> {
  if (DEMO) return [demoArtist(query)];
  const data = await api<AudiusUser[]>('/users/search', { query, limit });
  return data.map(mapUser);
}

export async function trendingPlaylists(limit = 12): Promise<Playlist[]> {
  if (DEMO) return demoPlaylists(limit);
  const data = await api<AudiusPlaylist[]>('/playlists/trending', { time: 'week', limit });
  return data.map(mapPlaylist);
}

export async function searchPlaylists(query: string, limit = 10): Promise<Playlist[]> {
  if (DEMO) return demoPlaylists(3);
  const data = await api<AudiusPlaylist[]>('/playlists/search', { query, limit });
  return data.map(mapPlaylist).filter((p) => p.trackCount > 1);
}

export async function playlist(id: string): Promise<Playlist | null> {
  if (DEMO) return { ...demoPlaylists(1)[0], id, tracks: demoTracks(14, id) };
  const [meta] = await api<AudiusPlaylist[]>(`/playlists/${encodeURIComponent(id)}`);
  if (!meta) return null;
  const tracks = await api<AudiusTrack[]>(`/playlists/${encodeURIComponent(id)}/tracks`);
  return { ...mapPlaylist(meta), tracks: playable(tracks) };
}

export async function artistByHandle(handle: string): Promise<{ artist: Artist; tracks: Track[] } | null> {
  if (DEMO) return { artist: demoArtist(handle), tracks: demoTracks(12, handle) };
  const user = await api<AudiusUser>(`/users/handle/${encodeURIComponent(handle)}`).catch(() => null);
  if (!user) return null;
  const tracks = await api<AudiusTrack[]>(`/users/${user.id}/tracks`, { sort: 'plays', limit: 40 }).catch(() => []);
  return { artist: mapUser(user), tracks: playable(tracks) };
}

/** Builds the stream address at play time (the node redirects to the audio file). */
export async function streamUrl(trackId: string): Promise<string> {
  const host = await audiusHost();
  return `${host}/v1/tracks/${encodeURIComponent(trackId)}/stream?app_name=${APP_NAME}`;
}
