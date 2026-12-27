'use client';
import clsx from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, ListMusic, Pause, Play, SkipForward, SlidersHorizontal, Volume1, Volume2, VolumeX } from 'lucide-react';
import { usePlayer } from './PlayerProvider';
import { Progress } from './Progress';
import { TransportRow } from './Controls';
import { Artwork } from '../Artwork';
import { isLiked, toggleLike, useLibrary } from '@/lib/library';

/** The floating glass dock: always there, never in the way. */
export function MiniPlayer() {
  const p = usePlayer();
  const lib = useLibrary();
  const t = p.current;
  return (
    <AnimatePresence>
      {t && (
        <motion.div
          initial={{ y: 120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 120, opacity: 0 }}
          transition={{ type: 'spring', damping: 26, stiffness: 260 }}
          className="fixed inset-x-2 bottom-[calc(68px+env(safe-area-inset-bottom))] z-40 lg:bottom-4 lg:left-[272px] lg:right-4"
        >
          <div className="glass-strong relative overflow-hidden rounded-[24px]">
            {/* Mobile */}
            <div className="flex items-center gap-3 p-2 pr-3 lg:hidden" onClick={() => p.setView('now')} role="button" aria-label="Open player">
              <Artwork src={t.artwork} seed={t.key} className={clsx('h-12 w-12', p.playing && 'shadow-[0_0_24px_rgba(var(--c1),.7)]')} rounded="rounded-[14px]" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-semibold">{t.title}</p>
                <p className="truncate text-[12.5px] text-soft">{t.artist}<span className="text-muted"> · {t.source === 'auralis' ? 'Original' : 'Audius'}</span></p>
              </div>
              <button className="icon-btn h-10 w-10" onClick={(e) => { e.stopPropagation(); toggleLike(t); }} aria-label="Like">
                <Heart className={clsx('h-5 w-5', isLiked(lib, t.key) ? 'fill-aura-pink text-aura-pink' : 'text-white')} />
              </button>
              <button className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-black" onClick={(e) => { e.stopPropagation(); p.toggle(); }} aria-label={p.playing ? 'Pause' : 'Play'}>
                {p.playing ? <Pause className="h-5 w-5 fill-black" /> : <Play className="ml-0.5 h-5 w-5 fill-black" />}
              </button>
              <button className="icon-btn h-10 w-10 text-white" onClick={(e) => { e.stopPropagation(); p.next(); }} aria-label="Next"><SkipForward className="h-5 w-5 fill-white" /></button>
              <Progress compact />
            </div>

            {/* Desktop */}
            <div className="hidden items-center gap-6 px-4 py-3 lg:flex">
              <button className="flex w-[28%] min-w-0 items-center gap-3 text-left" onClick={() => p.setView('now')}>
                <Artwork src={t.artwork} seed={t.key} className={clsx('h-14 w-14', p.playing && 'shadow-[0_0_30px_rgba(var(--c1),.7)]')} rounded="rounded-2xl" />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{t.title}</span>
                  <span className="block truncate text-sm text-soft">{t.artist}</span>
                </span>
              </button>
              <div className="flex max-w-xl flex-1 flex-col gap-0.5">
                <div className="mx-auto w-72"><TransportRow size={44} /></div>
                <Progress />
              </div>
              <div className="flex w-[24%] items-center justify-end gap-1">
                <button className="icon-btn" onClick={() => toggleLike(t)} aria-label="Like"><Heart className={clsx('h-5 w-5', isLiked(lib, t.key) && 'fill-aura-pink text-aura-pink')} /></button>
                <button className="icon-btn" onClick={() => p.setView('fx')} aria-label="Aura FX"><SlidersHorizontal className="h-5 w-5" /></button>
                <button className="icon-btn" onClick={() => p.setView('queue')} aria-label="Queue"><ListMusic className="h-5 w-5" /></button>
                <button className="icon-btn" onClick={() => p.setVolume(p.volume > 0 ? 0 : 0.9)} aria-label="Mute">
                  {p.volume === 0 ? <VolumeX className="h-5 w-5" /> : p.volume < 0.5 ? <Volume1 className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                </button>
                <input type="range" min={0} max={1} step={0.01} value={p.volume} aria-label="Volume" className="aura-range w-24"
                  style={{ ['--p' as string]: `${p.volume * 100}%` }} onChange={(e) => p.setVolume(Number(e.target.value))} />
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Toast() {
  const { toast } = usePlayer();
  return (
    <AnimatePresence>
      {toast && (
        <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }}
          className="glass-strong fixed left-1/2 top-[max(16px,env(safe-area-inset-top))] z-[80] -translate-x-1/2 rounded-full px-5 py-2.5 text-sm font-medium">
          {toast}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
