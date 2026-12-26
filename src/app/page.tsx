import { searchTracks, trending, trendingPlaylists } from '@/lib/audius';
import type { Playlist, Track } from '@/lib/types';
import { HomeView } from './_home/HomeView';

export const revalidate = 300;

async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch {
    return fallback;
  }
}

export default async function HomePage() {
  const [world, afro, piano, playlists] = await Promise.all([
    safe(trending({ time: 'week', limit: 30 }), [] as Track[]),
    safe(searchTracks('afrobeats', { limit: 20 }), [] as Track[]),
    safe(searchTracks('amapiano', { limit: 20 }), [] as Track[]),
    safe(trendingPlaylists(12), [] as Playlist[]),
  ]);
  // Interleave the African searches so the rail feels mixed, not two blocks.
  const africa: Track[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < Math.max(afro.length, piano.length); i++) {
    for (const t of [afro[i], piano[i]]) if (t && !seen.has(t.key)) (seen.add(t.key), africa.push(t));
  }
  return <HomeView world={world} africa={africa.slice(0, 24)} playlists={playlists} />;
}
