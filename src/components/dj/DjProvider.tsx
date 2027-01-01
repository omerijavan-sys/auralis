'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Vibe } from '@/lib/types';
import { djPlan, djTracks } from '@/lib/dj';
import { getLibrary } from '@/lib/library';
import { usePlayer } from '../player/PlayerProvider';

/** Aurora AI as the DJ: builds a set, talks between songs, and keeps the next set coming. */
interface DjState { on: boolean; busy: boolean; said: string[]; voice: boolean; canSpeak: boolean; start: (request?: string) => Promise<void>; stop: () => void; setVoice: (v: boolean) => void }
const Ctx = createContext<DjState | null>(null);
export const useDj = () => { const c = useContext(Ctx); if (!c) throw new Error('useDj outside DjProvider'); return c; };

const DJ_VIBE: Vibe = { id: 'dj', label: 'Aurora AI DJ', tagline: '', gradient: '', glow: '', search: {} };

export function DjProvider({ children }: { children: ReactNode }) {
  const p = usePlayer();
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string[]>([]);
  const [voice, setVoiceState] = useState(true);
  const [canSpeak, setCanSpeak] = useState(false);
  const request = useRef('');
  const setNo = useRef(0);
  const seen = useRef(new Set<string>());
  const working = useRef(false);
  const run = useRef(0);
  const live = useRef(p);
  live.current = p;
  const on = p.vibe?.id === DJ_VIBE.id;
  const voiceRef = useRef(voice);
  voiceRef.current = voice;

  useEffect(() => {
    setCanSpeak('speechSynthesis' in window);
    setVoiceState(localStorage.getItem('auralis.djVoice') !== 'off');
  }, []);

  const say = useCallback((line: string, notify = false) => {
    setSaid((x) => [line, ...x].slice(0, 12));
    if (notify) live.current.notify(line.length > 70 ? `${line.slice(0, 67)}…` : line);
    if (!voiceRef.current || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(line);
    u.rate = 1.03;
    u.onstart = () => live.current.duck(true);
    u.onend = u.onerror = () => live.current.duck(false);
    speechSynthesis.speak(u);
  }, []);

  const build = useCallback(async () => {
    const lib = getLibrary();
    const heard = [...lib.liked.slice(0, 10), ...lib.history.slice(0, 15).map((h) => h.track)];
    const count = new Map<string, number>();
    heard.forEach((t) => t.genre && count.set(t.genre, (count.get(t.genre) ?? 0) + 1));
    const plan = await djPlan({
      request: request.current, set: ++setNo.current, hour: new Date().getHours(),
      history: [...new Set(heard.map((t) => `${t.artist} - ${t.title}`))].slice(0, 15),
      taste: [...count].sort((a, b) => b[1] - a[1]).map(([g]) => g).slice(0, 5),
    });
    return { plan, tracks: await djTracks(plan, seen.current) };
  }, []);

  const start = useCallback(async (words = '') => {
    const mine = ++run.current;
    request.current = words.trim().slice(0, 200);
    setNo.current = 0;
    seen.current = new Set();
    working.current = true;
    setBusy(true);
    try {
      const { plan, tracks } = await build();
      if (mine !== run.current) return;
      if (!tracks.length) { live.current.notify('The DJ couldn’t reach the music. Check your connection.'); return; }
      say(`${plan.say} First up, ${tracks[0].title} by ${tracks[0].artist}.`);
      live.current.playTracks(tracks, 0, { vibe: DJ_VIBE });
    } finally {
      if (mine === run.current) { working.current = false; setBusy(false); }
    }
  }, [build, say]);

  const stop = useCallback(() => {
    run.current++;
    working.current = false;
    setBusy(false);
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    live.current.duck(false);
    live.current.endVibe();
  }, []);

  // the next set is asked for before this one runs out
  useEffect(() => {
    if (!on || working.current || !p.queue.length || p.queue.length - p.index > 3) return;
    const mine = run.current;
    working.current = true;
    build()
      .then(({ plan, tracks }) => {
        if (mine !== run.current || !tracks.length) return;
        live.current.extendQueue(tracks);
        say(plan.say, true);
      })
      .catch(() => undefined)
      .finally(() => { if (mine === run.current) working.current = false; });
  }, [on, p.index, p.queue.length, build, say]);

  // a short shout every third song
  const key = p.current?.key;
  useEffect(() => {
    const now = live.current;
    if (!on || !now.current || now.index === 0 || now.index % 3 !== 0) return;
    say(`That's the flow. Now, ${now.current.title}, by ${now.current.artist}.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const setVoice = useCallback((v: boolean) => {
    setVoiceState(v);
    localStorage.setItem('auralis.djVoice', v ? 'on' : 'off');
    if (!v && 'speechSynthesis' in window) { speechSynthesis.cancel(); live.current.duck(false); }
  }, []);

  const value = useMemo(() => ({ on, busy, said, voice, canSpeak, start, stop, setVoice }), [on, busy, said, voice, canSpeak, start, stop, setVoice]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
