import type { Vibe } from './types';

/** Vibe Radio stations. Each is an endless queue built from the Audius catalogue. */
export const VIBES: Vibe[] = [
  { id: 'afro', style: 'afro', label: 'Afro Heat', tagline: 'Afrobeats, amapiano, bongo', gradient: 'from-amber-400 via-orange-500 to-rose-500', glow: '251,146,60', search: { query: 'afrobeats' } },
  { id: 'amapiano', style: 'amapiano', label: 'Piano Nights', tagline: 'Log drums till sunrise', gradient: 'from-fuchsia-500 via-purple-500 to-indigo-500', glow: '192,132,252', search: { query: 'amapiano' } },
  { id: 'chill', style: 'chill', label: 'Float', tagline: 'Soft, slow, weightless', gradient: 'from-cyan-300 via-sky-500 to-indigo-500', glow: '56,189,248', search: { genre: 'Lo-Fi' } },
  { id: 'hype', style: 'hiphop', label: 'Hype', tagline: 'Turn it all the way up', gradient: 'from-red-500 via-pink-500 to-fuchsia-500', glow: '244,63,94', search: { genre: 'Hip-Hop/Rap', mood: 'Energizing' } },
  { id: 'love', style: 'love', label: 'Heartstrings', tagline: 'R&B and slow jams', gradient: 'from-pink-400 via-rose-500 to-red-500', glow: '244,114,182', search: { genre: 'R&B/Soul', mood: 'Romantic' } },
  { id: 'focus', style: 'focus', label: 'Deep Focus', tagline: 'Flow state, no words', gradient: 'from-emerald-300 via-teal-500 to-cyan-600', glow: '45,212,191', search: { genre: 'Ambient' } },
  { id: 'party', style: 'house', label: 'Club Aura', tagline: 'House, techno, dance', gradient: 'from-violet-500 via-blue-500 to-cyan-400', glow: '129,140,248', search: { genre: 'House' } },
  { id: 'gym', style: 'gym', label: 'Beast Mode', tagline: 'Trap and drill for the grind', gradient: 'from-lime-300 via-green-500 to-emerald-600', glow: '132,204,22', search: { genre: 'Trap' } },
  { id: 'dancehall', style: 'dancehall', label: 'Island Wave', tagline: 'Dancehall and reggae', gradient: 'from-yellow-300 via-lime-400 to-green-500', glow: '250,204,21', search: { genre: 'Dancehall' } },
  { id: 'gospel', style: 'gospel', label: 'Spirit', tagline: 'Gospel and worship', gradient: 'from-sky-200 via-indigo-300 to-violet-400', glow: '165,180,252', search: { genre: 'Devotional' } },
];

export const vibeById = (id: string) => VIBES.find((v) => v.id === id) ?? null;

export const GENRES = [
  'Afrobeats', 'Amapiano', 'Hip-Hop/Rap', 'R&B/Soul', 'Electronic', 'Pop', 'House', 'Dancehall', 'Reggae', 'Lo-Fi',
  'Trap', 'Jazz', 'Gospel', 'Ambient', 'Rock', 'Latin', 'Techno', 'Drum & Bass', 'Dubstep', 'Soundtrack',
];
