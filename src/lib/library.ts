'use client';
import { useSyncExternalStore } from 'react';
import type { Track } from './types';
import { likeOriginal } from './originals';

/**
 * The listener's library, kept on the device (works signed out) and backed up to their
 * Primegram account when signed in (auralis_libraries, see cloud.ts).
 */
export interface LocalPlaylist {
  id: string;
  title: string;
  createdAt: number;
  tracks: Track[];
  from?: { id: string; owner: string; artwork: string | null }; // saved from the catalogue
  offline?: boolean; // keep every song downloaded, including ones added later
  photo?: string; // the listener's own picture (small data URL)
  banner?: string;
}
export interface HistoryItem {
  track: Track;
  at: number;
  seconds: number; // listened seconds
}
export interface LibraryState {
  v: 1;
  liked: Track[];
  playlists: LocalPlaylist[];
  history: HistoryItem[]; // newest first, capped
  followed: { handle: string; name: string; avatar: string | null; source: Track['source'] }[];
  updatedAt: number;
  likedOffline?: boolean;
}

const KEY = 'auralis.library.v1';
const EMPTY: LibraryState = { v: 1, liked: [], playlists: [], history: [], followed: [], updatedAt: 0 };

let state: LibraryState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = { ...EMPTY, ...(JSON.parse(raw) as LibraryState) };
  } catch {
    state = EMPTY;
  }
}

function emit() {
  listeners.forEach((l) => l());
}

export function setLibrary(next: LibraryState, opts: { silent?: boolean } = {}) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full: keep in memory */
  }
  emit();
  if (!opts.silent) window.dispatchEvent(new CustomEvent('auralis:library-changed'));
}

function update(fn: (s: LibraryState) => LibraryState) {
  load();
  setLibrary({ ...fn(state), updatedAt: Date.now() });
}

export function getLibrary(): LibraryState {
  load();
  return state;
}

export function useLibrary(): LibraryState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getLibrary,
    () => EMPTY,
  );
}

/** Keep only what we need to replay a track later. */
const slim = (t: Track): Track => ({ ...t, streamUrl: t.source === 'auralis' ? t.streamUrl : undefined });

export const isLiked = (s: LibraryState, key: string) => s.liked.some((t) => t.key === key);

export function toggleLike(t: Track) {
  const on = !isLiked(getLibrary(), t.key);
  if (t.source === 'auralis') likeOriginal(t.id, on);
  update((s) => ({
    ...s,
    liked: isLiked(s, t.key) ? s.liked.filter((x) => x.key !== t.key) : [slim(t), ...s.liked],
  }));
}

export function recordListen(t: Track, seconds: number) {
  if (seconds < 1) return;
  update((s) => {
    const [head, ...rest] = s.history;
    // Same track still playing: add to the open entry.
    if (head && head.track.key === t.key && Date.now() - head.at < 15 * 60_000) {
      return { ...s, history: [{ ...head, seconds: head.seconds + seconds }, ...rest] };
    }
    return { ...s, history: [{ track: slim(t), at: Date.now(), seconds }, ...s.history].slice(0, 800) };
  });
}

export function createPlaylist(title: string, tracks: Track[] = []): string {
  const id = `pl_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  update((s) => ({ ...s, playlists: [{ id, title: title.trim() || 'My mix', createdAt: Date.now(), tracks: tracks.map(slim) }, ...s.playlists] }));
  return id;
}

/** Keeps a whole catalogue playlist in the library. */
export function savePlaylist(title: string, tracks: Track[], from: NonNullable<LocalPlaylist['from']>, offline?: boolean) {
  update((s) => s.playlists.some((p) => p.from?.id === from.id) ? s : {
    ...s,
    playlists: [{ id: `pl_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, title, createdAt: Date.now(), tracks: tracks.map(slim), from, offline }, ...s.playlists],
  });
}

export function editPlaylist(id: string, patch: Partial<Pick<LocalPlaylist, 'title' | 'offline' | 'photo' | 'banner'>>) {
  update((s) => ({ ...s, playlists: s.playlists.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
}

export function setLikedOffline(on: boolean) {
  update((s) => ({ ...s, likedOffline: on }));
}

export function unsavePlaylist(fromId: string) {
  update((s) => ({ ...s, playlists: s.playlists.filter((p) => p.from?.id !== fromId) }));
}

export function moveInPlaylist(id: string, key: string, by: 1 | -1) {
  update((s) => ({
    ...s,
    playlists: s.playlists.map((p) => {
      if (p.id !== id) return p;
      const tracks = [...p.tracks];
      const i = tracks.findIndex((x) => x.key === key);
      if (i < 0 || i + by < 0 || i + by >= tracks.length) return p;
      [tracks[i], tracks[i + by]] = [tracks[i + by], tracks[i]];
      return { ...p, tracks };
    }),
  }));
}

export function addToPlaylist(id: string, t: Track) {
  update((s) => ({
    ...s,
    playlists: s.playlists.map((p) => (p.id === id && !p.tracks.some((x) => x.key === t.key) ? { ...p, tracks: [...p.tracks, slim(t)] } : p)),
  }));
}

export function removeFromPlaylist(id: string, key: string) {
  update((s) => ({ ...s, playlists: s.playlists.map((p) => (p.id === id ? { ...p, tracks: p.tracks.filter((x) => x.key !== key) } : p)) }));
}

export function deletePlaylist(id: string) {
  update((s) => ({ ...s, playlists: s.playlists.filter((p) => p.id !== id) }));
}

export function toggleFollow(a: LibraryState['followed'][number]) {
  update((s) => ({
    ...s,
    followed: s.followed.some((f) => f.handle === a.handle && f.source === a.source)
      ? s.followed.filter((f) => !(f.handle === a.handle && f.source === a.source))
      : [a, ...s.followed],
  }));
}

/* --------------------------- Your Aura stats --------------------------- */

export interface AuraStats {
  minutes: number;
  tracks: number;
  streakDays: number;
  topArtists: { name: string; handle: string; avatar: string | null; minutes: number }[];
  topGenres: { genre: string; minutes: number }[];
  topTracks: { track: Track; minutes: number }[];
  auraScore: number;
  level: string;
}

const LEVELS: [number, string][] = [
  [0, 'Spark'], [120, 'Glow'], [600, 'Radiant'], [1800, 'Luminous'], [5000, 'Aurora'], [12000, 'Supernova'],
];

export function auraStats(s: LibraryState, sinceDays = 30): AuraStats {
  const since = Date.now() - sinceDays * 86400_000;
  const items = s.history.filter((h) => h.at >= since);
  const artists = new Map<string, AuraStats['topArtists'][number]>();
  const genres = new Map<string, number>();
  const tracks = new Map<string, { track: Track; minutes: number }>();
  let seconds = 0;
  for (const h of items) {
    const m = h.seconds / 60;
    seconds += h.seconds;
    const a = artists.get(h.track.artistHandle) ?? { name: h.track.artist, handle: h.track.artistHandle, avatar: h.track.artistAvatar ?? h.track.artwork, minutes: 0 };
    a.minutes += m;
    artists.set(h.track.artistHandle, a);
    if (h.track.genre) genres.set(h.track.genre, (genres.get(h.track.genre) ?? 0) + m);
    const t = tracks.get(h.track.key) ?? { track: h.track, minutes: 0 };
    t.minutes += m;
    tracks.set(h.track.key, t);
  }
  // Days in a row with listening, ending today or yesterday.
  const days = new Set(s.history.map((h) => new Date(h.at).toDateString()));
  let streak = 0;
  const d = new Date();
  if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);
  while (days.has(d.toDateString())) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  const minutes = Math.round(seconds / 60);
  const auraScore = Math.round(minutes * 3 + s.liked.length * 15 + streak * 40 + s.followed.length * 25 + s.playlists.length * 30);
  const level = [...LEVELS].reverse().find(([min]) => auraScore >= min)?.[1] ?? 'Spark';
  return {
    minutes,
    tracks: tracks.size,
    streakDays: streak,
    topArtists: [...artists.values()].sort((a, b) => b.minutes - a.minutes).slice(0, 5),
    topGenres: [...genres.entries()].map(([genre, minutes]) => ({ genre, minutes })).sort((a, b) => b.minutes - a.minutes).slice(0, 5),
    topTracks: [...tracks.values()].sort((a, b) => b.minutes - a.minutes).slice(0, 5),
    auraScore,
    level,
  };
}

export function nextLevel(score: number): { name: string; at: number } | null {
  const n = LEVELS.find(([min]) => min > score);
  return n ? { name: n[1], at: n[0] } : null;
}
