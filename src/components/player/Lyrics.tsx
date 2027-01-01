'use client';
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Loader2 } from 'lucide-react';
import { fetchLyrics, type Lyrics } from '@/lib/lyrics';
import { downloadedRow } from '@/lib/downloads';
import { usePlayer } from './PlayerProvider';

/** The current song's words, following along when LRCLIB has timings. Tap a line to jump there. */
export function LyricsView() {
  const p = usePlayer();
  const t = p.current;
  const [data, setData] = useState<{ key: string; lyrics: Lyrics | null; failed?: boolean } | null>(null);
  const [at, setAt] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  const live = useRef(p);
  live.current = p;

  useEffect(() => {
    if (!t) return;
    let on = true;
    (async () => {
      const saved = (await downloadedRow(t.key))?.lyrics;
      try {
        const lyrics = saved ?? (await fetchLyrics(t));
        if (on) setData({ key: t.key, lyrics });
      } catch {
        if (on) setData({ key: t.key, lyrics: null, failed: true });
      }
    })();
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t?.key]);

  const lines = data && data.key === t?.key ? data.lyrics?.synced : null;
  useEffect(() => {
    setAt(-1);
    if (!lines) return;
    const tick = () => {
      const now = live.current.getTime() + 0.25;
      let i = -1;
      while (i + 1 < lines.length && lines[i + 1].t <= now) i++;
      setAt(i);
    };
    tick();
    const iv = setInterval(tick, 250);
    return () => clearInterval(iv);
  }, [lines]);

  // scroll only the lyrics box, never the page
  useEffect(() => {
    const b = box.current;
    const el = b?.querySelector<HTMLElement>(`[data-i="${at}"]`);
    if (b && el) b.scrollTo({ top: el.offsetTop - b.clientHeight / 2 + el.clientHeight / 2, behavior: 'smooth' });
  }, [at]);

  if (!t) return <p className="p-6 text-center text-sm text-soft">Play a song to see its lyrics.</p>;
  if (!data || data.key !== t.key) return <p className="flex justify-center p-8 text-soft"><Loader2 className="h-5 w-5 animate-spin" /></p>;
  const l = data.lyrics;
  if (!l || (!l.synced && !l.plain)) {
    return (
      <p className="p-6 text-center text-sm leading-relaxed text-soft">
        {data.failed ? 'Couldn’t reach the lyrics library. Check your connection.' : l?.instrumental ? 'This one is instrumental.' : `No lyrics for “${t.title}” yet.`}
      </p>
    );
  }
  return (
    <div ref={box} className="no-scrollbar relative h-full overflow-y-auto px-5 py-6">
      {l.synced ? l.synced.map((x, i) => (
        <button key={i} data-i={i} onClick={() => p.seek(x.t)}
          className={clsx('block w-full py-1.5 text-left font-display text-[21px] font-bold leading-snug transition', i === at ? 'text-white' : 'text-white/30 hover:text-white/60')}>
          {x.line || '♪'}
        </button>
      )) : <p className="whitespace-pre-line text-[16px] leading-8 text-white/85">{l.plain}</p>}
      <p className="pt-6 text-[11px] text-muted">Lyrics from LRCLIB{l.synced ? '' : ' · not timed'}</p>
    </div>
  );
}
