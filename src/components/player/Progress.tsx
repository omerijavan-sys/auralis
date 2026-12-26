'use client';
import { useEffect, useRef, useState } from 'react';
import { usePlayer } from './PlayerProvider';
import { fmtTime } from '@/lib/format';

/** Seek bar that moves smoothly between the audio element's coarse time updates. */
export function Progress({ compact = false }: { compact?: boolean }) {
  const p = usePlayer();
  const [t, setT] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const live = useRef(p);
  live.current = p;

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      setT(live.current.getTime() || live.current.position);
      raf = requestAnimationFrame(loop);
    };
    if (p.playing) raf = requestAnimationFrame(loop);
    else setT(p.position);
    return () => cancelAnimationFrame(raf);
  }, [p.playing, p.position]);

  const dur = p.duration || p.current?.duration || 0;
  const shown = drag ?? t;
  const pct = dur ? Math.min(100, (shown / dur) * 100) : 0;

  if (compact) {
    return (
      <div className="absolute inset-x-4 bottom-0 h-[2px] overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: 'linear-gradient(90deg, rgb(var(--c1)), rgb(var(--c2)))', boxShadow: '0 0 10px rgb(var(--c1))' }} />
      </div>
    );
  }
  return (
    <div className="w-full">
      <input
        type="range" min={0} max={dur || 1} step={0.1} value={shown}
        aria-label="Seek"
        className="aura-range"
        style={{ ['--p' as string]: `${pct}%` }}
        onChange={(e) => setDrag(Number(e.target.value))}
        onPointerUp={() => { if (drag !== null) p.seek(drag); setDrag(null); }}
        onKeyUp={() => { if (drag !== null) p.seek(drag); setDrag(null); }}
      />
      <div className="mt-0.5 flex justify-between text-[11.5px] tabular-nums text-soft">
        <span>{fmtTime(shown)}</span>
        <span>-{fmtTime(Math.max(0, dur - shown))}</span>
      </div>
    </div>
  );
}
