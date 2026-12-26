'use client';
import clsx from 'clsx';
import { Loader2, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from 'lucide-react';
import { usePlayer } from './PlayerProvider';

export function PlayButton({ size = 64 }: { size?: number }) {
  const p = usePlayer();
  const icon = size * 0.38;
  return (
    <button
      onClick={p.toggle}
      aria-label={p.playing ? 'Pause' : 'Play'}
      className="relative flex items-center justify-center rounded-full bg-white text-black transition active:scale-95"
      style={{ width: size, height: size, boxShadow: '0 0 0 6px rgba(255,255,255,.06), 0 10px 40px -6px rgba(var(--c1), .8)' }}
    >
      {p.buffering && p.playing ? (
        <Loader2 style={{ width: icon, height: icon }} className="animate-spin" />
      ) : p.playing ? (
        <Pause style={{ width: icon, height: icon }} className="fill-black" />
      ) : (
        <Play style={{ width: icon, height: icon }} className="ml-[6%] fill-black" />
      )}
    </button>
  );
}

export function TransportRow({ size = 64 }: { size?: number }) {
  const p = usePlayer();
  return (
    <div className="flex items-center justify-between">
      <button className={clsx('icon-btn', p.shuffle && 'text-aura-cyan')} onClick={p.toggleShuffle} aria-label="Shuffle">
        <Shuffle className="h-5 w-5" />
      </button>
      <button className="icon-btn h-12 w-12 text-white" onClick={p.prev} aria-label="Previous"><SkipBack className="h-7 w-7 fill-white" /></button>
      <PlayButton size={size} />
      <button className="icon-btn h-12 w-12 text-white" onClick={p.next} aria-label="Next"><SkipForward className="h-7 w-7 fill-white" /></button>
      <button className={clsx('icon-btn', p.repeat !== 'off' && 'text-aura-cyan')} onClick={p.cycleRepeat} aria-label={`Repeat ${p.repeat}`}>
        {p.repeat === 'one' ? <Repeat1 className="h-5 w-5" /> : <Repeat className="h-5 w-5" />}
      </button>
    </div>
  );
}
