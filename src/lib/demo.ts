/**
 * Sample data for design previews only (NEXT_PUBLIC_AURALIS_DEMO=1).
 * Every name here is invented. Production always uses the live Audius catalogue.
 */
import type { Artist, Playlist, Track } from './types';

const PALETTES = [
  ['#f59e0b', '#ef4444', '#7c3aed'], ['#22d3ee', '#6366f1', '#a855f7'], ['#f472b6', '#8b5cf6', '#0ea5e9'],
  ['#34d399', '#06b6d4', '#3b82f6'], ['#fb7185', '#f97316', '#facc15'], ['#a78bfa', '#ec4899', '#f43f5e'],
  ['#2dd4bf', '#a3e635', '#22c55e'], ['#60a5fa', '#c084fc', '#f0abfc'], ['#f97316', '#db2777', '#4f46e5'],
];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
}

export function demoArt(seed: string): string {
  const h = hash(seed);
  const [a, b, c] = PALETTES[h % PALETTES.length];
  const x = 20 + (h % 60);
  const y = 20 + ((h >> 3) % 60);
  const r = 18 + ((h >> 5) % 22);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='.55' stop-color='${b}'/><stop offset='1' stop-color='${c}'/></linearGradient><radialGradient id='r'><stop offset='0' stop-color='#fff' stop-opacity='.85'/><stop offset='1' stop-color='#fff' stop-opacity='0'/></radialGradient></defs><rect width='100' height='100' fill='url(#g)'/><circle cx='${x}' cy='${y}' r='${r}' fill='url(#r)'/><circle cx='${100 - x}' cy='${100 - y}' r='${r * 1.6}' fill='none' stroke='#fff' stroke-opacity='.25' stroke-width='.8'/><circle cx='${100 - x}' cy='${100 - y}' r='${r * 1.1}' fill='none' stroke='#fff' stroke-opacity='.18' stroke-width='.6'/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const TITLES = [
  'Nairobi Neon', 'Midnight in Lagos', 'Aura Farming', 'Kilimanjaro Skies', 'Gold Dust', 'Log Drum Heaven', 'Velvet Rain',
  'Ocean Drive (Kisumu)', 'Afterglow', 'Zuri', 'City of Lights', 'Sauti Yangu', 'Electric Savannah', 'Sweet Like Mango',
  'No Sleep Tonight', 'Higher', 'Moonwalk on Moi Avenue', 'Pulse', 'Malaika Dreams', 'Fire Season',
];
const ARTISTS = ['Kito Waves', 'Amani Sol', 'Nia Vortex', 'DJ Baraka', 'Luna Kaya', 'Zawadi', 'Sifa Beats', 'Jabali', 'Neema Glow', 'Taji'];
const GENRES = ['Afrobeats', 'Amapiano', 'R&B/Soul', 'Hip-Hop/Rap', 'House', 'Lo-Fi', 'Dancehall', 'Electronic'];

export function demoTracks(n: number, seed = 'x'): Track[] {
  const s = hash(seed);
  return Array.from({ length: n }, (_, i) => {
    const k = (s + i * 7) % TITLES.length;
    const a = (s + i * 3) % ARTISTS.length;
    const id = `demo${k}-${a}`;
    return {
      key: `audius:${id}`, id, source: 'audius' as const, title: TITLES[k], artist: ARTISTS[a],
      artistHandle: ARTISTS[a].toLowerCase().replace(/[^a-z]/g, ''), artistAvatar: demoArt(ARTISTS[a]),
      artwork: demoArt(TITLES[k]), artworkLarge: demoArt(TITLES[k]), duration: 150 + ((s + i * 37) % 120),
      genre: GENRES[(s + i) % GENRES.length], mood: null, plays: 12000 + ((s * (i + 3)) % 2_400_000),
      likes: 900 + ((s * (i + 1)) % 90000), verified: i % 3 === 0, streamUrl: '/demo/tone.wav',
    };
  });
}

export function demoSearch(q: string, n: number) {
  return demoTracks(n, q);
}

export function demoArtist(handle: string): Artist {
  const name = ARTISTS[hash(handle) % ARTISTS.length];
  return {
    id: `demo-${handle}`, source: 'audius', name, handle, avatar: demoArt(name), cover: demoArt(name + 'cover'),
    bio: 'Sounds from Nairobi to the world.', followers: 48200, tracks: 23, verified: true, location: 'Nairobi, KE',
  };
}

export function demoPlaylists(n: number): Playlist[] {
  const names = ['Nairobi After Dark', 'Amapiano Essentials', 'Sunday Soul', 'Gengetone Gold', 'Lo-Fi Matatu', 'Afro Fusion Now', 'Focus Flow', 'Club Aura Live'];
  return Array.from({ length: n }, (_, i) => ({
    id: `demo-pl-${i}`, source: 'audius' as const, title: names[i % names.length], owner: ARTISTS[i % ARTISTS.length],
    artwork: demoArt(names[i % names.length]), trackCount: 18 + i * 3,
  }));
}

export function demoOriginals(): Track[] {
  return demoTracks(8, 'originals').map((t, i) => ({
    ...t, key: `auralis:o${i}`, id: `o${i}`, source: 'auralis' as const, tipUsername: t.artistHandle, verified: true,
  }));
}
