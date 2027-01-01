'use client';
import clsx from 'clsx';
import { ChevronLeft, Infinity as InfinityIcon, X } from 'lucide-react';
import { usePlayer } from './PlayerProvider';
import { Artwork, PlayingBars } from '../Artwork';
import { createPlaylist } from '@/lib/library';
import { TrackMenu } from '../TrackMenu';

export function QueuePanel() {
  const p = usePlayer();
  const upNext = p.queue.slice(p.index + 1, p.index + 60);
  return (
    <div className="flex max-h-[62vh] flex-col">
      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-3">
        <button className="icon-btn h-9 w-9" onClick={() => p.setView('now')} aria-label="Back"><ChevronLeft className="h-5 w-5" /></button>
        <div className="flex-1">
          <p className="font-display text-lg font-bold">Up next</p>
          <p className="text-[12px] text-soft">{p.vibe ? `${p.vibe.label} keeps going forever` : 'Songs like this one keep coming'}</p>
        </div>
        <button onClick={() => p.setAutoplay(!p.autoplay)} className={clsx('glass-pill px-3 py-1.5 text-xs', p.autoplay ? 'text-aura-cyan' : 'text-soft')}>
          <InfinityIcon className="h-4 w-4" /> {p.autoplay ? 'On' : 'Off'}
        </button>
      </div>
      <div className="overflow-y-auto p-2">
        {p.current && (
          <div className="mb-2 flex gap-2 px-1">
            <button className="glass-pill px-3 py-1.5 text-xs" onClick={() => { createPlaylist(`${p.current!.title} mix`, p.queue.slice(p.index, p.index + 60)); p.notify('Saved as a playlist'); }}>Save as playlist</button>
            {upNext.length > 0 && <button className="glass-pill px-3 py-1.5 text-xs" onClick={p.clearUpcoming}>Clear</button>}
          </div>
        )}
        {p.current && (
          <div className="mb-2 flex items-center gap-3 rounded-2xl bg-white/[0.07] px-2.5 py-2">
            <Artwork src={p.current.artwork} seed={p.current.key} className="h-11 w-11" rounded="rounded-xl" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-aura-cyan">{p.current.title}</p>
              <p className="truncate text-xs text-soft">{p.current.artist}</p>
            </div>
            <PlayingBars paused={!p.playing} />
          </div>
        )}
        {upNext.length === 0 && <p className="px-3 py-8 text-center text-sm text-soft">Nothing queued. Autoplay will pick something that fits.</p>}
        {upNext.map((t, k) => {
          const i = p.index + 1 + k;
          return (
            <div key={`${t.key}-${i}`} className="group flex items-center gap-3 rounded-2xl px-2.5 py-2 hover:bg-white/[0.06]">
              <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => p.jumpTo(i)}>
                <Artwork src={t.artwork} seed={t.key} className="h-11 w-11" rounded="rounded-xl" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{t.title}</span>
                  <span className="block truncate text-xs text-soft">{t.artist}</span>
                </span>
              </button>
              <TrackMenu track={t} buttonClass="h-8 w-8" />
              <button className="icon-btn h-8 w-8 opacity-60 group-hover:opacity-100" onClick={() => p.removeAt(i)} aria-label="Remove"><X className="h-4 w-4" /></button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
