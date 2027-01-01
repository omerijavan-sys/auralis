'use client';
import type { Artist, Track } from './types';
import { DEMO, hasSupabase } from './env';
import { supabaseBrowser } from './supabase/client';
import { demoArt, demoOriginals } from './demo';

/** Auralis Originals: songs uploaded by artists on Auralis (table auralis_tracks). */

export interface OriginalRow {
  id: string;
  artist_id: string;
  title: string;
  genre: string | null;
  mood: string | null;
  audio_url: string;
  cover_url: string | null;
  duration_s: number;
  play_count: number;
  like_count: number;
  created_at: string;
  artist?: { user_id: string; stage_name: string; username: string | null; avatar_url: string | null; verified: boolean } | null;
}

export function mapOriginal(r: OriginalRow): Track {
  const handle = r.artist?.username ?? r.artist_id;
  return {
    key: `auralis:${r.id}`,
    id: r.id,
    source: 'auralis',
    title: r.title,
    artist: r.artist?.stage_name ?? 'Auralis artist',
    artistHandle: handle,
    artistAvatar: r.artist?.avatar_url ?? null,
    artwork: r.cover_url ?? demoArt(r.id),
    artworkLarge: r.cover_url ?? demoArt(r.id),
    duration: r.duration_s,
    genre: r.genre,
    mood: r.mood,
    plays: r.play_count,
    likes: r.like_count,
    verified: Boolean(r.artist?.verified),
    streamUrl: r.audio_url,
    tipUsername: r.artist?.username ?? null,
    releaseDate: r.created_at,
  };
}

const SELECT = 'id, artist_id, title, genre, mood, audio_url, cover_url, duration_s, play_count, like_count, created_at, artist:auralis_artists!inner(user_id, stage_name, username, avatar_url, verified)';

/** Newest or most played Originals. Empty (not an error) until the tables exist. */
export async function listOriginals(opts: { order?: 'new' | 'hot'; limit?: number; artistId?: string } = {}): Promise<Track[]> {
  if (DEMO) return demoOriginals();
  if (!hasSupabase()) return [];
  let q = supabaseBrowser().from('auralis_tracks').select(SELECT).eq('status', 'live');
  if (opts.artistId) q = q.eq('artist_id', opts.artistId);
  q = opts.order === 'hot' ? q.order('play_count', { ascending: false }) : q.order('created_at', { ascending: false });
  const { data, error } = await q.limit(opts.limit ?? 24);
  if (error) return [];
  return (data as unknown as OriginalRow[]).map(mapOriginal);
}

export async function searchOriginals(query: string): Promise<Track[]> {
  if (DEMO) return demoOriginals().slice(0, 4);
  if (!hasSupabase() || !query.trim()) return [];
  const like = `%${query.replace(/[%_]/g, '')}%`;
  const live = () => supabaseBrowser().from('auralis_tracks').select(SELECT).eq('status', 'live');
  // by song title, and by the artist's name
  const [a, b] = await Promise.all([live().ilike('title', like).limit(10), live().ilike('artist.stage_name', like).limit(10)]);
  const rows = [...((a.data ?? []) as unknown as OriginalRow[]), ...((b.data ?? []) as unknown as OriginalRow[])];
  return [...new Map(rows.map((r) => [r.id, r])).values()].map(mapOriginal);
}

export interface OriginalArtist extends Artist {
  userId: string;
}

export async function originalArtist(username: string): Promise<{ artist: OriginalArtist; tracks: Track[] } | null> {
  if (DEMO) {
    const tracks = demoOriginals();
    return {
      artist: { id: 'demo', userId: 'demo', source: 'auralis', name: tracks[0].artist, handle: username, avatar: tracks[0].artistAvatar ?? null, cover: demoArt(username + 'c'), bio: 'Nairobi-born producer. Afro fusion, late nights, big drums.', followers: 12400, tracks: tracks.length, verified: true, location: 'Nairobi, Kenya', tipUsername: username },
      tracks,
    };
  }
  if (!hasSupabase()) return null;
  const sb = supabaseBrowser();
  const { data: a } = await sb.from('auralis_artists').select('user_id, stage_name, username, avatar_url, cover_url, bio, location, verified, follower_count').eq('username', username).maybeSingle();
  if (!a) return null;
  const tracks = await listOriginals({ artistId: a.user_id, order: 'hot', limit: 50 });
  return {
    artist: {
      id: a.user_id, userId: a.user_id, source: 'auralis', name: a.stage_name, handle: a.username ?? username,
      avatar: a.avatar_url, cover: a.cover_url, bio: a.bio, location: a.location, verified: a.verified,
      followers: a.follower_count ?? 0, tracks: tracks.length, tipUsername: a.username,
    },
    tracks,
  };
}

/** Counts a play after 30 seconds of listening (the server limits repeats). */
export function logOriginalPlay(trackId: string) {
  if (DEMO || !hasSupabase()) return;
  supabaseBrowser().rpc('auralis_log_play', { _track: trackId }).then(() => undefined, () => undefined);
}

/** Keeps an Original's like count in step with the heart (signed-in listeners only). */
export function likeOriginal(trackId: string, on: boolean) {
  if (DEMO || !hasSupabase()) return;
  supabaseBrowser().rpc('auralis_like', { _track: trackId, _on: on }).then(() => undefined, () => undefined);
}
