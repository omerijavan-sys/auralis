'use client';
import Link from 'next/link';
import clsx from 'clsx';
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { Artwork } from '../Artwork';
import { usePlayer } from './PlayerProvider';
import { appleControls, useApple } from '@/lib/applemusic';

/** What Apple Music is playing (Apple's own player), shown apart from Auralis's player so the source is clear. */
export function AppleBar() {
  const am = useApple();
  const p = usePlayer();
  if (!am.now) return null;
  const stacked = !!p.current; // Auralis's dock sits below it
  return (
    <div className={clsx('fixed inset-x-2 z-40 lg:left-[272px] lg:right-4',
      stacked ? 'bottom-[calc(140px+env(safe-area-inset-bottom))] lg:bottom-[100px]' : 'bottom-[calc(68px+env(safe-area-inset-bottom))] lg:bottom-4')}>
      <div className="glass-strong flex items-center gap-3 rounded-[22px] p-2 pr-3">
        <Artwork src={am.now.artwork} seed={`am:${am.now.id}`} className="h-11 w-11" rounded="rounded-[12px]" />
        <Link href="/apple-music" className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold">{am.now.title}</p>
          <p className="truncate text-[12px] text-soft">{am.now.artist}<span className="text-rose-300"> · Apple Music</span></p>
        </Link>
        <button className="icon-btn h-9 w-9 text-white" onClick={appleControls.prev} aria-label="Previous"><SkipBack className="h-4 w-4 fill-white" /></button>
        <button className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black" onClick={appleControls.toggle} aria-label={am.playing ? 'Pause' : 'Play'}>
          {am.playing ? <Pause className="h-4 w-4 fill-black" /> : <Play className="ml-0.5 h-4 w-4 fill-black" />}
        </button>
        <button className="icon-btn h-9 w-9 text-white" onClick={appleControls.next} aria-label="Next"><SkipForward className="h-4 w-4 fill-white" /></button>
      </div>
    </div>
  );
}
