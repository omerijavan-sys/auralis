'use client';
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Download, ExternalLink, Gift, Heart, ListEnd, ListPlus, MoreHorizontal, Plus, Share2, SkipForward, UserRound } from 'lucide-react';
import Link from 'next/link';
import type { Track } from '@/lib/types';
import { usePlayer } from './player/PlayerProvider';
import { addToPlaylist, createPlaylist, isLiked, toggleLike, useLibrary } from '@/lib/library';
import { openPrimePay, tipUrl } from '@/lib/primepay';
import { appleSearchUrl, spotifySearchUrl } from '@/lib/applemusic';
import { artistHref } from '@/lib/links';
import { download, removeDownload, useDownloads } from '@/lib/downloads';

export function TrackMenu({ track, className }: { track: Track; className?: string }) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const p = usePlayer();
  const lib = useLibrary();
  const liked = isLiked(lib, track.key);
  const dl = useDownloads();
  const saved = dl.items.some((d) => d.key === track.key);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && (setOpen(false), setPick(false));
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const item = 'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-white/90 hover:bg-white/10';
  const done = () => {
    setOpen(false);
    setPick(false);
  };

  async function share() {
    const url = `${window.location.origin}${artistHref(track)}`;
    const text = `${track.title} by ${track.artist} on Auralis`;
    try {
      if (navigator.share) await navigator.share({ title: text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        p.notify('Link copied');
      }
    } catch {
      /* cancelled */
    }
    done();
  }

  return (
    <div ref={ref} className={clsx('relative', className)} onClick={(e) => e.stopPropagation()}>
      <button className="icon-btn h-9 w-9" aria-label="More" onClick={() => setOpen((o) => !o)}>
        <MoreHorizontal className="h-5 w-5" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.14 }}
            className="glass-strong absolute right-0 top-10 z-50 w-60 origin-top-right rounded-2xl p-1.5"
          >
            {!pick ? (
              <>
                <button className={item} onClick={() => { toggleLike(track); done(); }}>
                  <Heart className={clsx('h-4 w-4', liked && 'fill-aura-pink text-aura-pink')} /> {liked ? 'Remove from Liked' : 'Like'}
                </button>
                <button className={item} onClick={() => { p.playNext(track); done(); }}><SkipForward className="h-4 w-4" /> Play next</button>
                <button className={item} onClick={() => { p.addToQueue(track); done(); }}><ListEnd className="h-4 w-4" /> Add to queue</button>
                <button className={item} onClick={() => {
                  if (saved) removeDownload(track.key).then(() => p.notify('Download removed'));
                  else { p.notify('Downloading…'); download(track).then(() => p.notify(`Downloaded ${track.title}`), (e: Error) => p.notify(e.message)); }
                  done();
                }}>
                  {saved ? <CheckCircle2 className="h-4 w-4 text-aura-cyan" /> : <Download className="h-4 w-4" />} {saved ? 'Remove download' : 'Download'}
                </button>
                <button className={item} onClick={() => setPick(true)}><ListPlus className="h-4 w-4" /> Add to playlist</button>
                <Link className={item} href={artistHref(track)} onClick={done}><UserRound className="h-4 w-4" /> Go to artist</Link>
                {track.tipUsername && (
                  <a className={item} href={tipUrl(track.tipUsername, track.id)} onClick={openPrimePay}><Gift className="h-4 w-4 text-aura-gold" /> Tip the artist</a>
                )}
                <a className={item} href={spotifySearchUrl(`${track.title} ${track.artist}`)} target="_blank" rel="noopener noreferrer" onClick={done}><ExternalLink className="h-4 w-4" /> Find on Spotify</a>
                <a className={item} href={appleSearchUrl(`${track.title} ${track.artist}`)} target="_blank" rel="noopener noreferrer" onClick={done}><ExternalLink className="h-4 w-4" /> Find on Apple Music</a>
                <button className={item} onClick={share}><Share2 className="h-4 w-4" /> Share</button>
              </>
            ) : (
              <>
                <button className={item} onClick={() => { createPlaylist(`${track.title} mix`, [track]); p.notify('Playlist made'); done(); }}>
                  <Plus className="h-4 w-4" /> New playlist
                </button>
                <div className="max-h-56 overflow-y-auto">
                  {lib.playlists.map((pl) => (
                    <button key={pl.id} className={item} onClick={() => { addToPlaylist(pl.id, track); p.notify(`Added to ${pl.title}`); done(); }}>
                      <ListPlus className="h-4 w-4" /> <span className="truncate">{pl.title}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
