export type Source = 'audius' | 'auralis';

/** One playable song, from the Audius world catalogue or an Auralis Original. */
export interface Track {
  key: string; // `${source}:${id}`, unique across sources
  id: string;
  source: Source;
  title: string;
  artist: string;
  artistHandle: string; // Audius handle, or Primegram username for Originals
  artistAvatar?: string | null;
  artwork: string | null;
  artworkLarge?: string | null;
  duration: number; // seconds
  genre?: string | null;
  tags?: string | null;
  mood?: string | null;
  plays?: number;
  likes?: number;
  verified?: boolean;
  streamUrl?: string | null; // Originals carry their R2 URL; Audius builds it at play time
  tipUsername?: string | null; // Primegram username that receives Prime Pay tips
  releaseDate?: string | null;
}

export interface Artist {
  id: string;
  source: Source;
  name: string;
  handle: string;
  avatar: string | null;
  cover?: string | null;
  bio?: string | null;
  followers?: number;
  tracks?: number;
  verified?: boolean;
  location?: string | null;
  tipUsername?: string | null;
}

export interface Playlist {
  id: string;
  source: Source | 'local';
  title: string;
  owner: string;
  artwork: string | null;
  description?: string | null;
  trackCount: number;
  tracks?: Track[];
}

export interface Vibe {
  id: string;
  label: string;
  tagline: string;
  gradient: string; // tailwind gradient classes
  glow: string; // rgb for glows
  style?: string; // see match.ts
  search: { query?: string; genre?: string; mood?: string };
}
