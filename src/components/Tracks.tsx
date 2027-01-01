'use client';
import clsx from 'clsx';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { BadgeCheck, Heart, Pause, Play, Sparkles } from 'lucide-react';
import type { Track } from '@/lib/types';
import { usePlayer } from './player/PlayerProvider';
import { Artwork, PlayingBars } from './Artwork';
import { TrackMenu } from './TrackMenu';
import { DownloadButton } from './Downloads';
import { fmtCount, fmtTime } from '@/lib/format';
import { isLiked, toggleLike, useLibrary } from '@/lib/library';
import { artistHref } from '@/lib/links';

/** Big square glass card for rails. */
export function TrackCard({ track, list, index }: { track: Track; list: Track[]; index: number }) {
  const p = usePlayer();
  const isCurrent = p.current?.key === track.key;
  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      className="group w-[164px] shrink-0 snap-start sm:w-[188px]"
    >
      <button
        className="glass relative block w-full overflow-hidden rounded-[22px] p-2 text-left"
        onClick={() => (isCurrent ? p.toggle() : p.playSong(track))}
        aria-label={`Play ${track.title}`}
      >
        <div className="relative">
          <Artwork src={track.artwork} seed={track.key} className="w-full" rounded="rounded-[16px]" />
          <div className="absolute inset-0 rounded-[16px] bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 transition group-hover:opacity-100" />
          <span className={clsx(
            'absolute bottom-2.5 right-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-white text-black shadow-[0_8px_30px_rgba(0,0,0,.5)] transition',
            isCurrent ? 'scale-100 opacity-100' : 'translate-y-2 scale-90 opacity-0 group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100',
          )}>
            {isCurrent && p.playing ? <Pause className="h-5 w-5 fill-black" /> : <Play className="ml-0.5 h-5 w-5 fill-black" />}
          </span>
          {track.source === 'auralis' && (
            <span className="absolute left-2.5 top-2.5 flex items-center gap-1 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-aura-gold backdrop-blur-md">
              <Sparkles className="h-3 w-3" /> Original
            </span>
          )}
        </div>
        <div className="px-1 pb-1 pt-2.5">
          <p className={clsx('truncate text-[14px] font-semibold', isCurrent ? 'text-aura-cyan' : 'text-white')}>{track.title}</p>
          <p className="mt-0.5 flex items-center gap-1 truncate text-[12.5px] text-soft">
            <span className="truncate">{track.artist}</span>
            {track.verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-aura-cyan" />}
          </p>
        </div>
      </button>
      <div className="mt-1 flex justify-end gap-1">
        <DownloadButton track={track} />
        <TrackMenu track={track} />
      </div>
    </motion.div>
  );
}

/** One line in a list, Apple Music style but glassy. */
export function TrackRow({ track, list, index, showIndex, showArt = true, radio, inPlaylist }: { track: Track; list: Track[]; index: number; showIndex?: boolean; showArt?: boolean; radio?: boolean; inPlaylist?: string }) {
  const p = usePlayer();
  const lib = useLibrary();
  const isCurrent = p.current?.key === track.key;
  const liked = isLiked(lib, track.key);
  // from a chart or search, songs like it come next; in a playlist, the playlist goes on
  const play = () => (radio ? p.playSong(track) : p.playTracks(list, index));
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => (isCurrent ? p.toggle() : play())}
      onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && play()}
      className={clsx(
        'group flex items-center gap-3 rounded-2xl px-2.5 py-2 transition hover:bg-white/[0.06]',
        isCurrent && 'bg-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,.08)]',
      )}
    >
      {showIndex && (
        <span className="w-6 shrink-0 text-center text-sm tabular-nums text-muted">
          {isCurrent ? <PlayingBars paused={!p.playing} className="mx-auto justify-center" /> : index + 1}
        </span>
      )}
      {showArt && (
        <div className="relative shrink-0">
          <Artwork src={track.artwork} seed={track.key} className="h-12 w-12" rounded="rounded-xl" />
          {!showIndex && isCurrent && (
            <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/45"><PlayingBars paused={!p.playing} /></span>
          )}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className={clsx('truncate text-[15px] font-medium', isCurrent ? 'text-aura-cyan' : 'text-white')}>{track.title}</p>
        <p className="flex items-center gap-1.5 truncate text-[13px] text-soft">
          {track.source === 'auralis' && <span className="rounded bg-aura-gold/15 px-1 text-[10px] font-bold uppercase text-aura-gold">Original</span>}
          <Link href={artistHref(track)} onClick={(e) => e.stopPropagation()} className="truncate hover:text-white hover:underline">{track.artist}</Link>
          {track.verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-aura-cyan" />}
          {!!track.plays && <span className="hidden shrink-0 text-muted sm:inline">· {fmtCount(track.plays)} plays</span>}
        </p>
      </div>
      <button
        className={clsx('icon-btn hidden h-9 w-9 sm:inline-flex', liked ? 'text-aura-pink' : 'opacity-0 group-hover:opacity-100')}
        aria-label={liked ? 'Unlike' : 'Like'}
        onClick={(e) => { e.stopPropagation(); toggleLike(track); }}
      >
        <Heart className={clsx('h-[18px] w-[18px]', liked && 'fill-aura-pink')} />
      </button>
      <span className="hidden w-11 text-right text-[13px] tabular-nums text-muted sm:block">{fmtTime(track.duration)}</span>
      <DownloadButton track={track} />
      <TrackMenu track={track} inPlaylist={inPlaylist} />
    </div>
  );
}

export function Rail({ title, subtitle, children, action }: { title: string; subtitle?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="mt-9">
      <div className="mb-3.5 flex items-end justify-between gap-4 px-1">
        <div>
          <h2 className="h-display text-[21px] sm:text-2xl">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[13px] text-soft">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="no-scrollbar -mx-4 flex snap-x gap-3.5 overflow-x-auto px-4 pb-3 sm:-mx-1 sm:px-1">{children}</div>
    </section>
  );
}

export function RailSkeleton({ n = 6 }: { n?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="w-[164px] shrink-0 sm:w-[188px]">
          <div className="skeleton aspect-square w-full rounded-[22px]" />
          <div className="skeleton mt-3 h-3.5 w-3/4 rounded" />
          <div className="skeleton mt-2 h-3 w-1/2 rounded" />
        </div>
      ))}
    </>
  );
}

export function RowsSkeleton({ n = 6 }: { n?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-2.5 py-2">
          <div className="skeleton h-12 w-12 rounded-xl" />
          <div className="flex-1">
            <div className="skeleton h-3.5 w-1/2 rounded" />
            <div className="skeleton mt-2 h-3 w-1/3 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}
