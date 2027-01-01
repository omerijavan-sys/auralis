'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Track, Vibe } from '@/lib/types';
import { searchTracks, streamUrl } from '@/lib/audius';
import { recordListen } from '@/lib/library';
import { artworkColors, seedColor } from '@/lib/color';
import { androidPlayer } from '@/lib/android';
import { logOriginalPlay } from '@/lib/originals';
import { downloadedRow } from '@/lib/downloads';
import { similarTracks } from '@/lib/similar';
import { pick, shuffled, styleById, styleTracks } from '@/lib/match';
import { rememberPlayed } from '@/lib/played';

export type Repeat = 'off' | 'all' | 'one';
export type FxPreset = 'flat' | 'bass' | 'vocal' | 'night' | 'club' | 'acoustic';

export interface FxState {
  preset: FxPreset;
  bass: number; // dB -6..12
  mid: number; // dB -6..6
  treble: number; // dB -6..8
  orbit: boolean; // 8D: sound circles around your head
  wide: boolean; // stereo widening feel via short delay
}

export const FX_PRESETS: Record<FxPreset, { label: string; bass: number; mid: number; treble: number }> = {
  flat: { label: 'Pure', bass: 0, mid: 0, treble: 0 },
  bass: { label: 'Bass Aura', bass: 9, mid: -1, treble: 1 },
  vocal: { label: 'Vocal Glow', bass: -2, mid: 4, treble: 3 },
  night: { label: 'Night Drive', bass: 5, mid: -2, treble: -3 },
  club: { label: 'Club', bass: 7, mid: 1, treble: 5 },
  acoustic: { label: 'Live Room', bass: 2, mid: 2, treble: 4 },
};

type RGB = [number, number, number];

interface PlayerState {
  queue: Track[];
  index: number;
  current: Track | null;
  playing: boolean;
  buffering: boolean;
  position: number;
  duration: number;
  volume: number;
  shuffle: boolean;
  repeat: Repeat;
  vibe: Vibe | null;
  autoplay: boolean;
  colors: RGB[];
  fx: FxState;
  fxReady: boolean; // the visualizer and FX can hear this track
  sleepAt: number | null;
  view: 'none' | 'now' | 'queue' | 'fx';
  toast: string | null;
  panel: null | 'artist' | 'lyrics'; // the drawer on the right
}

interface PlayerApi extends PlayerState {
  playTracks: (tracks: Track[], start?: number, opts?: { vibe?: Vibe | null }) => void;
  playSong: (t: Track) => void; // this song, then songs like it
  addAllToQueue: (t: Track[]) => void;
  clearUpcoming: () => void;
  playVibe: (vibe: Vibe) => Promise<void>;
  playNext: (t: Track) => void;
  addToQueue: (t: Track) => void;
  removeAt: (i: number) => void;
  jumpTo: (i: number) => void;
  toggle: () => void;
  pause: () => void;
  resume: () => void;
  next: () => void;
  prev: () => void;
  seek: (s: number) => void;
  setVolume: (v: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setAutoplay: (b: boolean) => void;
  setFx: (fx: Partial<FxState>) => void;
  setSleep: (minutes: number | null) => void;
  setView: (v: PlayerState['view']) => void;
  notify: (msg: string) => void;
  setPanel: (v: PlayerState['panel']) => void;
  extendQueue: (tracks: Track[]) => void;
  endVibe: () => void; // the DJ or a radio stops: what is queued still plays
  duck: (on: boolean) => void; // quieter while the DJ talks
  getAnalyser: () => AnalyserNode | null;
  getTime: () => number;
  /** For Listen Together: load a track at a position without touching the queue rules. */
  syncTo: (t: Track, position: number, playing: boolean) => Promise<void>;
}

const Ctx = createContext<PlayerApi | null>(null);

export function usePlayer(): PlayerApi {
  const c = useContext(Ctx);
  if (!c) throw new Error('usePlayer outside PlayerProvider');
  return c;
}

/** A station's songs: only its style, and new each time. */
async function vibeTracks(vibe: Vibe, exclude: Set<string>): Promise<Track[]> {
  const style = styleById(vibe.style);
  if (style) return styleTracks(style, 25, exclude);
  const list = await searchTracks(vibe.search.query ?? '', { genre: vibe.search.genre, mood: vibe.search.mood, limit: 40 });
  return pick(list.map((t) => ({ t, score: 1 })), 25, exclude);
}

const FX_KEY = 'auralis.fx.v1';
const VOL_KEY = 'auralis.volume';
const LAST_KEY = 'auralis.last.v1';

export function PlayerProvider({ children, seed, seedView = 'none' }: { children: ReactNode; seed?: Track[]; seedView?: PlayerState['view'] }) {
  const [s, setS] = useState<PlayerState>(() => ({
    queue: seed ?? [], index: seed?.length ? 0 : -1, current: seed?.[0] ?? null, playing: false, buffering: false, position: 0, duration: 0, volume: 0.9,
    shuffle: false, repeat: 'off', vibe: null, autoplay: true, colors: [[139, 92, 246], [34, 211, 238]],
    fx: { preset: 'flat', bass: 0, mid: 0, treble: 0, orbit: false, wide: false }, fxReady: false, sleepAt: null,
    view: seedView, toast: null, panel: null,
  }));
  const sRef = useRef(s);
  sRef.current = s;

  // Two audio elements: one wired to Web Audio (needs CORS), one plain fallback.
  const fxEl = useRef<HTMLAudioElement | null>(null);
  const plainEl = useRef<HTMLAudioElement | null>(null);
  const active = useRef<HTMLAudioElement | null>(null);
  const graph = useRef<{
    ctx: AudioContext; gain: GainNode; bass: BiquadFilterNode; mid: BiquadFilterNode; treble: BiquadFilterNode;
    pan: StereoPannerNode; analyser: AnalyserNode; delay: DelayNode; delayGain: GainNode;
  } | null>(null);
  const loadToken = useRef(0);
  const listened = useRef({ key: '', seconds: 0, logged: false, lastTick: 0 });
  const sleepTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refilling = useRef<Promise<void> | null>(null);
  const queueGen = useRef(0); // changes when a new queue starts, so late results are dropped

  const set = useCallback((p: Partial<PlayerState> | ((x: PlayerState) => Partial<PlayerState>)) => {
    setS((x) => ({ ...x, ...(typeof p === 'function' ? p(x) : p) }));
  }, []);

  const notify = useCallback((msg: string) => {
    set({ toast: msg });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => set({ toast: null }), 2600);
  }, [set]);

  /* ----------------------------- setup ----------------------------- */

  useEffect(() => {
    const a = new Audio();
    a.crossOrigin = 'anonymous';
    a.preload = 'auto';
    const b = new Audio();
    b.preload = 'auto';
    fxEl.current = a;
    plainEl.current = b;
    active.current = a;
    try {
      const fx = JSON.parse(localStorage.getItem(FX_KEY) ?? 'null') as FxState | null;
      const vol = Number(localStorage.getItem(VOL_KEY) ?? '0.9');
      set((x) => ({ fx: fx ? { ...x.fx, ...fx } : x.fx, volume: Number.isFinite(vol) ? vol : 0.9 }));
      a.volume = b.volume = Number.isFinite(vol) ? vol : 0.9;
    } catch {
      /* defaults */
    }
    return () => {
      a.pause();
      b.pause();
      graph.current?.ctx.close().catch(() => undefined);
    };
  }, [set]);

  /** Web Audio graph, built on the first user gesture (browsers require it). */
  const ensureGraph = useCallback(() => {
    if (graph.current || !fxEl.current) return graph.current;
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      const src = ctx.createMediaElementSource(fxEl.current);
      const bass = ctx.createBiquadFilter();
      bass.type = 'lowshelf';
      bass.frequency.value = 110;
      const mid = ctx.createBiquadFilter();
      mid.type = 'peaking';
      mid.frequency.value = 1400;
      mid.Q.value = 0.9;
      const treble = ctx.createBiquadFilter();
      treble.type = 'highshelf';
      treble.frequency.value = 6500;
      const pan = ctx.createStereoPanner();
      const delay = ctx.createDelay(0.05);
      delay.delayTime.value = 0.018;
      const delayGain = ctx.createGain();
      delayGain.gain.value = 0;
      const gain = ctx.createGain();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.82;
      src.connect(bass).connect(mid).connect(treble);
      treble.connect(pan);
      treble.connect(delay).connect(delayGain).connect(pan);
      pan.connect(gain).connect(analyser).connect(ctx.destination);
      graph.current = { ctx, gain, bass, mid, treble, pan, analyser, delay, delayGain };
      applyFx(sRef.current.fx);
    } catch {
      graph.current = null;
    }
    return graph.current;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyFx = useCallback((fx: FxState) => {
    const g = graph.current;
    if (!g) return;
    const t = g.ctx.currentTime;
    g.bass.gain.setTargetAtTime(fx.bass, t, 0.08);
    g.mid.gain.setTargetAtTime(fx.mid, t, 0.08);
    g.treble.gain.setTargetAtTime(fx.treble, t, 0.08);
    g.delayGain.gain.setTargetAtTime(fx.wide ? 0.35 : 0, t, 0.1);
    if (!fx.orbit) g.pan.pan.setTargetAtTime(0, t, 0.2);
  }, []);

  // 8D orbit: slowly swing the sound around the listener.
  useEffect(() => {
    if (!s.fx.orbit) return;
    let raf = 0;
    const start = performance.now();
    const loop = () => {
      const g = graph.current;
      if (g) g.pan.pan.value = Math.sin(((performance.now() - start) / 1000) * ((Math.PI * 2) / 9)) * 0.85;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [s.fx.orbit]);

  /* ----------------------------- listening log ----------------------------- */

  const flushListen = useCallback(() => {
    const l = listened.current;
    const t = sRef.current.current;
    if (t && l.key === t.key && l.seconds >= 1) {
      recordListen(t, Math.round(l.seconds));
      l.seconds = 0;
    }
  }, []);

  /* ----------------------------- loading ----------------------------- */

  const offlineUrl = useRef('');
  const resolveSrc = useCallback(async (t: Track) => {
    const saved = await downloadedRow(t.key);
    if (saved) {
      if (offlineUrl.current) URL.revokeObjectURL(offlineUrl.current);
      offlineUrl.current = URL.createObjectURL(saved.blob);
      return offlineUrl.current;
    }
    if (t.streamUrl) return t.streamUrl;
    return streamUrl(t.id);
  }, []);

  const load = useCallback(
    async (t: Track, opts: { at?: number; play?: boolean } = {}) => {
      const token = ++loadToken.current;
      flushListen();
      if (opts.play ?? true) rememberPlayed(t.key);
      listened.current = { key: t.key, seconds: 0, logged: false, lastTick: 0 };
      const play = opts.play ?? true;
      set({ current: t, position: opts.at ?? 0, duration: t.duration || 0, buffering: true, playing: play });
      artworkColors(t.artworkLarge ?? t.artwork, t.key).then((colors) => {
        if (token === loadToken.current) set({ colors });
      });
      const src = await resolveSrc(t);
      if (token !== loadToken.current) return;
      const fx = fxEl.current!;
      const plain = plainEl.current!;
      fx.pause();
      plain.pause();
      if (play) ensureGraph();
      if (graph.current?.ctx.state === 'suspended') graph.current.ctx.resume().catch(() => undefined);
      const useFx = Boolean(graph.current);
      const el = useFx ? fx : plain;
      active.current = el;
      set({ fxReady: useFx });
      el.src = src;
      if (opts.at) {
        const seekWhenReady = () => {
          try {
            el.currentTime = opts.at ?? 0;
          } catch {
            /* not seekable yet */
          }
        };
        el.addEventListener('loadedmetadata', seekWhenReady, { once: true });
      }
      if (play) el.play().catch(() => set({ playing: false, buffering: false }));
      else el.load();
      if ('mediaSession' in navigator) {
        const art = t.artworkLarge ?? t.artwork;
        navigator.mediaSession.metadata = new MediaMetadata({
          title: t.title, artist: t.artist, album: 'Auralis',
          artwork: art ? [{ src: art, sizes: '480x480' }] : [],
        });
      }
    },
    [ensureGraph, flushListen, resolveSrc, set],
  );

  /** If the CORS-wired element fails, retry the same track on the plain element. */
  const fallbackToPlain = useCallback(async () => {
    const t = sRef.current.current;
    const plain = plainEl.current;
    if (!t || !plain || active.current === plain) return false;
    const at = fxEl.current?.currentTime ?? 0;
    active.current = plain;
    set({ fxReady: false });
    plain.src = await resolveSrc(t);
    if (at) plain.addEventListener('loadedmetadata', () => (plain.currentTime = at), { once: true });
    if (sRef.current.playing) plain.play().catch(() => set({ playing: false }));
    return true;
  }, [resolveSrc, set]);

  /* ----------------------------- queue ----------------------------- */

  const refill = useCallback((seed?: Track): Promise<void> => {
    const st = sRef.current;
    if (refilling.current) return refilling.current;
    // the DJ fills its own queue; with repeat on, the listener wants this list again, not more songs
    if (st.vibe?.id === 'dj' || (st.repeat === 'all' && st.queue.length > 1) || (!st.vibe && !st.autoplay)) return Promise.resolve();
    const gen = queueGen.current;
    const job = (async () => {
      try {
        const seen = new Set(st.queue.map((q) => q.key));
        let fresh: Track[] = [];
        const like = seed ?? st.current;
        if (st.vibe) {
          fresh = await vibeTracks(st.vibe, seen);
        } else if (like) {
          fresh = await similarTracks(like, seen);
        }
        if (fresh.length && gen === queueGen.current) {
          const queue = [...sRef.current.queue, ...fresh.slice(0, 15)];
          sRef.current = { ...sRef.current, queue };
          set({ queue });
        }
      } catch {
        /* try again next time */
      }
    })();
    refilling.current = job;
    job.finally(() => { if (refilling.current === job) refilling.current = null; });
    return job;
  }, [set]);

  const goTo = useCallback(
    (i: number, play = true) => {
      const st = sRef.current;
      const t = st.queue[i];
      if (!t) return;
      set({ index: i });
      load(t, { play });
      if (st.queue.length - i <= 3) refill(t);
    },
    [load, refill, set],
  );

  const next = useCallback(() => {
    const st = sRef.current;
    if (!st.queue.length) return;
    let i = st.index + 1;
    if (i >= sRef.current.queue.length) {
      if (st.repeat === 'all' && st.queue.length > 1) i = 0;
      else {
        refill().then(() => {
          if (sRef.current.queue.length > st.index + 1) goTo(st.index + 1);
          else set({ playing: false });
        });
        return;
      }
    }
    goTo(i);
  }, [goTo, refill, set]);

  const prev = useCallback(() => {
    const st = sRef.current;
    const el = active.current;
    if (el && el.currentTime > 4) {
      el.currentTime = 0;
      return;
    }
    if (st.index > 0) goTo(st.index - 1);
    else if (el) el.currentTime = 0;
  }, [goTo]);

  /* ----------------------------- element events ----------------------------- */

  useEffect(() => {
    const els = [fxEl.current, plainEl.current].filter(Boolean) as HTMLAudioElement[];
    const isActive = (e: Event) => e.currentTarget === active.current;
    const onTime = (e: Event) => {
      if (!isActive(e)) return;
      const el = e.currentTarget as HTMLAudioElement;
      set({ position: el.currentTime });
      const l = listened.current;
      const now = performance.now();
      if (!el.paused && l.lastTick) l.seconds += Math.min(2, (now - l.lastTick) / 1000);
      l.lastTick = now;
      if (l.seconds >= 30) {
        const t = sRef.current.current;
        if (t && !l.logged && t.source === 'auralis') {
          l.logged = true;
          logOriginalPlay(t.id);
        }
        flushListen();
      }
    };
    const onMeta = (e: Event) => {
      if (!isActive(e)) return;
      const d = (e.currentTarget as HTMLAudioElement).duration;
      if (Number.isFinite(d) && d > 0) set({ duration: d });
    };
    const onPlaying = (e: Event) => {
      if (!isActive(e)) return;
      set({ playing: true, buffering: false });
      window.dispatchEvent(new Event('auralis-player-play')); // Apple Music's player stops
    };
    const onPause = (e: Event) => {
      if (!isActive(e)) return;
      listened.current.lastTick = 0;
      set({ playing: false });
    };
    const onWaiting = (e: Event) => isActive(e) && set({ buffering: true });
    const onEnded = (e: Event) => {
      if (!isActive(e)) return;
      flushListen();
      if (sRef.current.repeat === 'one') {
        const el = e.currentTarget as HTMLAudioElement;
        el.currentTime = 0;
        el.play().catch(() => undefined);
        return;
      }
      next();
    };
    const onError = async (e: Event) => {
      if (!isActive(e)) return;
      if (e.currentTarget === fxEl.current && (await fallbackToPlain())) return;
      notify('That song would not play, skipping');
      setTimeout(() => next(), 600);
    };
    const map: [string, (e: Event) => void][] = [
      ['timeupdate', onTime], ['loadedmetadata', onMeta], ['playing', onPlaying], ['pause', onPause],
      ['waiting', onWaiting], ['ended', onEnded], ['error', onError],
    ];
    els.forEach((el) => map.forEach(([n, f]) => el.addEventListener(n, f)));
    return () => els.forEach((el) => map.forEach(([n, f]) => el.removeEventListener(n, f)));
  }, [fallbackToPlain, flushListen, next, notify, set]);

  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && flushListen();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flushListen);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flushListen);
    };
  }, [flushListen]);

  /* ----------------------------- controls ----------------------------- */

  const pause = useCallback(() => active.current?.pause(), []);
  const resume = useCallback(() => {
    const el = active.current;
    if (!el) return;
    if (!el.src && sRef.current.current) {
      load(sRef.current.current, { at: sRef.current.position });
      return;
    }
    ensureGraph();
    graph.current?.ctx.resume().catch(() => undefined);
    el.play().catch(() => undefined);
  }, [ensureGraph, load]);
  const toggle = useCallback(() => (active.current && !active.current.paused ? pause() : resume()), [pause, resume]);

  const seek = useCallback((sec: number) => {
    const el = active.current;
    if (!el) return;
    el.currentTime = Math.max(0, Math.min(sec, (Number.isFinite(el.duration) ? el.duration : sRef.current.duration) - 0.25));
    set({ position: el.currentTime });
  }, [set]);

  const setVolume = useCallback((v: number) => {
    const vol = Math.max(0, Math.min(1, v));
    if (fxEl.current) fxEl.current.volume = vol;
    if (plainEl.current) plainEl.current.volume = vol;
    localStorage.setItem(VOL_KEY, String(vol));
    set({ volume: vol });
  }, [set]);

  const inOrder = useRef<Track[] | null>(null); // the list as it was before shuffle
  const toggleShuffle = useCallback(() => {
    const st = sRef.current;
    const on = !st.shuffle;
    const head = st.queue.slice(0, st.index + 1);
    let ahead = st.queue.slice(st.index + 1);
    if (on) {
      inOrder.current = st.queue;
      ahead = shuffled(ahead);
    } else if (inOrder.current) {
      // carry on from the current song in the original order
      const order = inOrder.current;
      const at = order.findIndex((t) => t.key === st.current?.key);
      const known = new Set(order.map((t) => t.key));
      ahead = [...(at >= 0 ? order.slice(at + 1) : []), ...ahead.filter((t) => !known.has(t.key))];
      inOrder.current = null;
    }
    const queue = [...head, ...ahead];
    sRef.current = { ...st, queue, shuffle: on };
    set({ queue, shuffle: on });
    notify(on ? 'Shuffle on' : 'Playing in order');
  }, [notify, set]);

  const cycleRepeat = useCallback(() => {
    const repeat: Repeat = sRef.current.repeat === 'off' ? 'all' : sRef.current.repeat === 'all' ? 'one' : 'off';
    sRef.current = { ...sRef.current, repeat };
    set({ repeat });
    notify(repeat === 'all' ? 'Repeating the list' : repeat === 'one' ? 'Repeating this song' : 'Repeat off');
    try { localStorage.setItem('auralis.repeat', repeat); } catch { /* full */ }
  }, [notify, set]);

  // let the player itself loop one song: it keeps working with the screen off
  useEffect(() => {
    for (const el of [fxEl.current, plainEl.current]) if (el) el.loop = s.repeat === 'one';
  }, [s.repeat]);
  useEffect(() => {
    const r = localStorage.getItem('auralis.repeat');
    if (r === 'all' || r === 'one') set({ repeat: r });
  }, [set]);

  const playTracks = useCallback(
    (tracks: Track[], start = 0, opts: { vibe?: Vibe | null } = {}) => {
      if (!tracks.length) return;
      // a new list: shuffle stays on for it, starting with the chosen song
      inOrder.current = null;
      if (sRef.current.shuffle) {
        inOrder.current = tracks;
        const first = tracks[Math.max(0, Math.min(start, tracks.length - 1))];
        tracks = [first, ...shuffled(tracks.filter((t) => t !== first))];
        start = 0;
      }
      queueGen.current++;
      refilling.current = null;
      sRef.current = { ...sRef.current, queue: tracks, vibe: opts.vibe ?? null };
      set({ queue: tracks, vibe: opts.vibe ?? null });
      goTo(Math.max(0, Math.min(start, tracks.length - 1)));
    },
    [goTo, set],
  );

  const playSong = useCallback((t: Track) => playTracks([t], 0), [playTracks]);

  const addAllToQueue = useCallback((list: Track[]) => {
    if (!list.length) return;
    if (!sRef.current.current) return playTracks(list);
    set((x) => ({ queue: [...x.queue, ...list] }));
    notify(`${list.length} songs added to the queue`);
  }, [notify, playTracks, set]);

  const clearUpcoming = useCallback(() => set((x) => ({ queue: x.queue.slice(0, x.index + 1) })), [set]);

  // Come back to the song you left, where you left it (paused).
  useEffect(() => {
    if (seed?.length) return;
    try {
      const last = JSON.parse(localStorage.getItem(LAST_KEY) ?? 'null') as { queue: Track[]; index: number; position: number } | null;
      const t = last?.queue[last.index];
      if (!last || !t || sRef.current.current) return;
      set({ queue: last.queue, index: last.index, current: t, position: last.position, duration: t.duration });
      artworkColors(t.artworkLarge ?? t.artwork, t.key).then((colors) => set({ colors }));
    } catch {
      /* start fresh */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const save = () => {
      const st = sRef.current;
      if (!st.current || st.index < 0) return;
      const from = Math.max(0, st.index - 10);
      try {
        localStorage.setItem(LAST_KEY, JSON.stringify({ queue: st.queue.slice(from, from + 60), index: st.index - from, position: active.current?.currentTime || st.position }));
      } catch {
        /* storage full */
      }
    };
    const iv = setInterval(() => { if (sRef.current.playing) save(); }, 5000);
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', save);
    return () => { clearInterval(iv); window.removeEventListener('pagehide', save); document.removeEventListener('visibilitychange', save); };
  }, []);

  const playVibe = useCallback(
    async (vibe: Vibe) => {
      set({ vibe, buffering: true });
      notify(`Tuning into ${vibe.label}`);
      try {
        const list = await vibeTracks(vibe, new Set());
        if (!list.length) {
          notify('Nothing on that vibe right now');
          set({ buffering: false });
          return;
        }
        playTracks(list.slice(0, 25), 0, { vibe });
      } catch {
        notify('Could not reach the music catalogue. Check your connection.');
        set({ buffering: false });
      }
    },
    [notify, playTracks, set],
  );

  const playNext = useCallback((t: Track) => {
    set((x) => {
      if (!x.current) return {};
      const q = [...x.queue];
      q.splice(x.index + 1, 0, t);
      return { queue: q };
    });
    if (!sRef.current.current) playTracks([t]);
    else notify('Playing next');
  }, [notify, playTracks, set]);

  const addToQueue = useCallback((t: Track) => {
    if (!sRef.current.current) return playTracks([t]);
    set((x) => ({ queue: [...x.queue, t] }));
    notify('Added to queue');
  }, [notify, playTracks, set]);

  const removeAt = useCallback((i: number) => {
    set((x) => {
      if (i === x.index) return {};
      const q = x.queue.filter((_, j) => j !== i);
      return { queue: q, index: i < x.index ? x.index - 1 : x.index };
    });
  }, [set]);

  const setFx = useCallback((p: Partial<FxState>) => {
    set((x) => {
      let fx = { ...x.fx, ...p };
      if (p.preset) fx = { ...fx, ...FX_PRESETS[p.preset], preset: p.preset };
      else if (p.bass !== undefined || p.mid !== undefined || p.treble !== undefined) fx.preset = x.fx.preset;
      applyFx(fx);
      localStorage.setItem(FX_KEY, JSON.stringify(fx));
      return { fx };
    });
  }, [applyFx, set]);

  const setSleep = useCallback((minutes: number | null) => {
    if (sleepTimer.current) clearTimeout(sleepTimer.current);
    if (!minutes) {
      set({ sleepAt: null });
      return;
    }
    const at = Date.now() + minutes * 60_000;
    set({ sleepAt: at });
    notify(`Sleep timer: ${minutes} min`);
    sleepTimer.current = setTimeout(() => {
      // Fade out over 8 seconds, then pause.
      const el = active.current;
      const start = el?.volume ?? 1;
      let step = 0;
      const iv = setInterval(() => {
        step++;
        if (el) el.volume = Math.max(0, start * (1 - step / 40));
        if (step >= 40) {
          clearInterval(iv);
          el?.pause();
          if (el) el.volume = start;
          set({ sleepAt: null });
        }
      }, 200);
    }, minutes * 60_000);
  }, [notify, set]);

  const syncTo = useCallback(async (t: Track, position: number, playing: boolean) => {
    const st = sRef.current;
    if (st.current?.key !== t.key) {
      sRef.current = { ...st, queue: [t], index: 0, vibe: null };
      set({ queue: [t], index: 0, vibe: null });
      await load(t, { at: position, play: playing });
      return;
    }
    const el = active.current;
    if (!el) return;
    if (Math.abs(el.currentTime - position) > 1.5) el.currentTime = position;
    if (playing && el.paused) resume();
    if (!playing && !el.paused) el.pause();
  }, [load, resume, set]);

  // Lock-screen and headphone controls.
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    ms.setActionHandler('play', resume);
    ms.setActionHandler('pause', pause);
    ms.setActionHandler('nexttrack', next);
    ms.setActionHandler('previoustrack', prev);
    ms.setActionHandler('seekto', (d) => d.seekTime !== undefined && seek(d.seekTime));
    return () => {
      (['play', 'pause', 'nexttrack', 'previoustrack', 'seekto'] as MediaSessionAction[]).forEach((a) => ms.setActionHandler(a, null));
    };
  }, [next, pause, prev, resume, seek]);

  useEffect(() => {
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = s.playing ? 'playing' : 'paused';
  }, [s.playing]);

  // Auralis for Android: the app's media notification and lock screen (window.AuroraPlayer), and its buttons.
  const nativeKey = useRef('');
  useEffect(() => {
    const native = androidPlayer();
    const t = s.current;
    if (!native) return;
    if (!t) { if (nativeKey.current) native.stop(); nativeKey.current = ''; return; }
    // the position only needs sending when something else changes (the lock screen keeps counting by itself)
    const key = `${t.key}|${s.playing}|${Math.round(s.duration)}`;
    if (key === nativeKey.current) return;
    nativeKey.current = key;
    native.update(JSON.stringify({
      title: t.title, artist: t.artist, art: t.artworkLarge ?? t.artwork ?? '',
      playing: s.playing, position: s.position, duration: s.duration || t.duration || 0,
    }));
  }, [s]);

  // Apple Music started (its own player, see lib/applemusic): ours stops.
  useEffect(() => {
    const stop = () => pause();
    window.addEventListener('apple-music-play', stop);
    return () => window.removeEventListener('apple-music-play', stop);
  }, [pause]);

  useEffect(() => {
    if (!androidPlayer()) return;
    const onAction = (e: Event) => {
      const what = String((e as CustomEvent).detail ?? '');
      if (what === 'play') resume();
      else if (what === 'pause') pause();
      else if (what === 'next') next();
      else if (what === 'previous') prev();
      else if (what.startsWith('seek:')) seek(Number(what.slice(5)) / 1000);
    };
    window.addEventListener('aurora-media', onAction);
    return () => window.removeEventListener('aurora-media', onAction);
  }, [next, pause, prev, resume, seek]);

  const api = useMemo<PlayerApi>(() => ({
    ...s,
    playTracks, playSong, addAllToQueue, clearUpcoming, playVibe, playNext, addToQueue, removeAt, jumpTo: (i) => goTo(i), toggle, pause, resume, next, prev, seek, setVolume,
    toggleShuffle,
    cycleRepeat,
    setAutoplay: (b) => set({ autoplay: b }),
    setFx, setSleep, setView: (view) => set({ view }), notify,
    setPanel: (panel) => set({ panel }),
    extendQueue: (more) => set((x) => ({ queue: [...x.queue, ...more] })),
    endVibe: () => set({ vibe: null }),
    duck: (on) => {
      for (const el of [fxEl.current, plainEl.current]) if (el) el.volume = sRef.current.volume * (on ? 0.25 : 1);
    },
    getAnalyser: () => (sRef.current.fxReady ? graph.current?.analyser ?? null : null),
    getTime: () => active.current?.currentTime ?? 0,
    syncTo,
  }), [s, playTracks, playSong, addAllToQueue, clearUpcoming, playVibe, playNext, addToQueue, removeAt, goTo, toggle, pause, resume, next, prev, seek, setVolume, set, setFx, setSleep, notify, syncTo, toggleShuffle, cycleRepeat]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export { seedColor };
