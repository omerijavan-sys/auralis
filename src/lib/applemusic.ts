'use client';
import { useSyncExternalStore } from 'react';

/**
 * Apple Music in Auralis, through Apple's own MusicKit on the web. Listeners sign in with their own
 * Apple Music subscription and hear full songs played by Apple's player, which is kept apart from
 * Auralis's player: Apple's terms let its songs play only as MusicKit renders them, so Aura FX, the
 * visualizer and Listen Together don't touch them. MusicKit is loaded from Apple's address, never bundled.
 */

// Minimal typing of the parts of MusicKit we use.
interface MKSong {
  id: string;
  attributes: {
    name: string; artistName: string; albumName?: string; durationInMillis?: number; url?: string;
    artwork?: { url: string; width: number; height: number };
  };
}
interface MKInstance {
  isAuthorized: boolean;
  storefrontId: string;
  playbackState: number;
  currentPlaybackTime: number;
  currentPlaybackDuration: number;
  nowPlayingItem?: { id: string; title: string; artistName: string; artworkURL?: string; attributes?: MKSong['attributes'] } | null;
  authorize(): Promise<string>;
  unauthorize(): Promise<void>;
  setQueue(o: { songs?: string[]; startWith?: number; startPlaying?: boolean }): Promise<unknown>;
  play(): Promise<void>; pause(): void; skipToNextItem(): Promise<void>; skipToPreviousItem(): Promise<void>;
  seekToTime(t: number): Promise<void>;
  addEventListener(name: string, fn: (e?: unknown) => void): void;
  api: { music(path: string, params?: Record<string, unknown>): Promise<{ data: { results?: { songs?: { data: MKSong[] } }; data?: MKSong[] } }> };
}
interface MKGlobal { configure(o: unknown): Promise<MKInstance>; getInstance(): MKInstance }

export type AppleSong = { id: string; title: string; artist: string; album: string; artwork: string | null; url: string | null; duration: number };

export type AppleState = {
  status: 'idle' | 'loading' | 'off' | 'ready' | 'error';
  authorized: boolean;
  playing: boolean;
  now: AppleSong | null;
  position: number;
  duration: number;
  error: string | null;
};

let state: AppleState = { status: 'idle', authorized: false, playing: false, now: null, position: 0, duration: 0, error: null };
const subs = new Set<() => void>();
const emit = (p: Partial<AppleState>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
let instance: MKInstance | null = null;
let starting: Promise<MKInstance | null> | null = null;

const SCRIPT = 'https://js-cdn.music.apple.com/musickit/v3/musickit.js';

export function artworkUrl(a: MKSong['attributes']['artwork'] | undefined, size = 300): string | null {
  return a?.url ? a.url.replace('{w}', String(size)).replace('{h}', String(size)) : null;
}

function toSong(s: MKSong): AppleSong {
  const a = s.attributes;
  return { id: s.id, title: a.name, artist: a.artistName, album: a.albumName ?? '', artwork: artworkUrl(a.artwork), url: a.url ?? null, duration: (a.durationInMillis ?? 0) / 1000 };
}

function loadScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if ((window as unknown as { MusicKit?: MKGlobal }).MusicKit) return resolve();
    document.addEventListener('musickitloaded', () => resolve(), { once: true });
    if (document.querySelector(`script[src="${SCRIPT}"]`)) return;
    const s = document.createElement('script');
    s.src = SCRIPT; s.async = true; s.setAttribute('data-web-components', '');
    s.onerror = () => reject(new Error('Apple Music could not load'));
    document.head.appendChild(s);
  });
}

/** Starts MusicKit once. Resolves null when Apple Music isn't switched on for Auralis yet. */
export function startApple(): Promise<MKInstance | null> {
  if (instance) return Promise.resolve(instance);
  if (starting) return starting;
  emit({ status: 'loading', error: null });
  starting = (async () => {
    const res = await fetch('/api/apple-music/token').catch(() => null);
    if (!res || !res.ok) { emit({ status: 'off' }); return null; }
    const { token } = (await res.json()) as { token: string };
    await loadScript();
    const MK = (window as unknown as { MusicKit: MKGlobal }).MusicKit;
    const mk = await MK.configure({ developerToken: token, app: { name: 'Auralis', build: '1.0' } });
    instance = mk;
    const sync = () => {
      const it = mk.nowPlayingItem;
      emit({
        authorized: mk.isAuthorized,
        playing: mk.playbackState === 2, // MusicKit.PlaybackStates.playing
        now: it ? { id: it.id, title: it.title ?? it.attributes?.name ?? '', artist: it.artistName ?? it.attributes?.artistName ?? '', album: it.attributes?.albumName ?? '',
          artwork: it.attributes?.artwork ? artworkUrl(it.attributes.artwork) : (it.artworkURL ?? null), url: it.attributes?.url ?? null, duration: mk.currentPlaybackDuration } : null,
        duration: mk.currentPlaybackDuration || 0,
      });
    };
    mk.addEventListener('authorizationStatusDidChange', sync);
    mk.addEventListener('playbackStateDidChange', sync);
    mk.addEventListener('nowPlayingItemDidChange', sync);
    mk.addEventListener('playbackTimeDidChange', () => emit({ position: mk.currentPlaybackTime || 0, duration: mk.currentPlaybackDuration || state.duration }));
    // Auralis's own player started: Apple's stops, so two songs never play over each other.
    window.addEventListener('auralis-player-play', () => { if (mk.playbackState === 2) mk.pause(); });
    sync();
    emit({ status: 'ready' });
    return mk;
  })().catch((e: unknown) => {
    starting = null;
    emit({ status: 'error', error: e instanceof Error ? e.message : 'Apple Music could not start' });
    return null;
  });
  return starting;
}

export async function connectApple(): Promise<boolean> {
  const mk = await startApple();
  if (!mk) return false;
  try { await mk.authorize(); } catch { /* closed the window */ }
  emit({ authorized: mk.isAuthorized });
  return mk.isAuthorized;
}

export async function disconnectApple() {
  const mk = await startApple();
  if (mk) { mk.pause(); await mk.unauthorize().catch(() => undefined); }
  emit({ authorized: false, playing: false, now: null });
}

export async function searchApple(term: string): Promise<AppleSong[]> {
  const mk = await startApple();
  if (!mk || !term.trim()) return [];
  const sf = mk.storefrontId || 'us';
  const r = await mk.api.music(`/v1/catalog/${sf}/search`, { term, types: 'songs', limit: 25 });
  return (r.data.results?.songs?.data ?? []).map(toSong);
}

export async function playApple(ids: string[], start = 0) {
  const mk = await startApple();
  if (!mk) return;
  window.dispatchEvent(new Event('apple-music-play')); // Auralis's player pauses
  await mk.setQueue({ songs: ids, startWith: start, startPlaying: true });
}

export const appleControls = {
  toggle: () => { if (!instance) return; if (instance.playbackState === 2) instance.pause(); else { window.dispatchEvent(new Event('apple-music-play')); void instance.play(); } },
  next: () => { void instance?.skipToNextItem(); },
  prev: () => { void instance?.skipToPreviousItem(); },
  seek: (t: number) => { void instance?.seekToTime(t); },
  pause: () => instance?.pause(),
};

export function useApple(): AppleState {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state, () => state);
}

/** A search on Spotify or Apple Music for a song, for "find it there" links (no API, just their own pages). */
export const spotifySearchUrl = (q: string) => `https://open.spotify.com/search/${encodeURIComponent(q)}`;
export const appleSearchUrl = (q: string) => `https://music.apple.com/search?term=${encodeURIComponent(q)}`;
