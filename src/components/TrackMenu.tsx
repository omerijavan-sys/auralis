'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { ArrowDown, ArrowUp, CheckCircle2, Download, ExternalLink, Gift, Heart, ListEnd, ListPlus, Plus, Share2, SkipForward, Sparkles, Trash2, UserRound, Users } from 'lucide-react';
import type { Track } from '@/lib/types';
import { usePlayer } from './player/PlayerProvider';
import { addToPlaylist, createPlaylist, moveInPlaylist, removeFromPlaylist, isLiked, toggleLike, useLibrary } from '@/lib/library';
import { openPrimePay, tipUrl } from '@/lib/primepay';
import { appleSearchUrl, spotifySearchUrl } from '@/lib/applemusic';
import { artistHref } from '@/lib/links';
import { download, removeDownload, useDownloads } from '@/lib/downloads';
import { newRoomCode } from '@/lib/rooms';
import { DotMenu, menuItem as item } from './Sheet';

export function TrackMenu({ track, buttonClass, inPlaylist }: { track: Track; buttonClass?: string; inPlaylist?: string }) {
  const [pick, setPick] = useState(false);
  const p = usePlayer();
  const router = useRouter();
  const lib = useLibrary();
  const liked = isLiked(lib, track.key);
  const dl = useDownloads();
  const saved = dl.items.some((d) => d.key === track.key);

  async function share() {
    const url = `${window.location.origin}${artistHref(track)}`;
    const text = `${track.title} by ${track.artist} on Auralis`;
    try {
      if (navigator.share) await navigator.share({ title: text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); p.notify('Link copied'); }
    } catch { /* cancelled */ }
  }

  return (
    <DotMenu title={`${track.title} · ${track.artist}`} buttonClass={buttonClass} onClose={() => setPick(false)}>
      {(close) => {
        const then = (fn: () => void) => () => { fn(); close(); };
        if (pick) {
          return (
            <>
              <button className={item} onClick={then(() => { createPlaylist(`${track.title} mix`, [track]); p.notify('Playlist made'); })}><Plus className="h-4 w-4" /> New playlist</button>
              {lib.playlists.map((pl) => (
                <button key={pl.id} className={item} onClick={then(() => { addToPlaylist(pl.id, track); p.notify(`Added to ${pl.title}`); })}>
                  <ListPlus className="h-4 w-4 shrink-0" /> <span className="truncate">{pl.title}</span>
                </button>
              ))}
            </>
          );
        }
        return (
          <>
            <button className={item} onClick={then(() => {
              if (saved) removeDownload(track.key).then(() => p.notify('Download removed'));
              else { p.notify('Downloading…'); download(track).then(() => p.notify(`Downloaded ${track.title}`), (e: Error) => p.notify(e.message)); }
            })}>
              {saved ? <CheckCircle2 className="h-4 w-4 text-aura-cyan" /> : <Download className="h-4 w-4" />} {saved ? 'Remove download' : 'Download'}
            </button>
            <button className={item} onClick={then(() => { p.playSong(track); p.notify('Mixing songs like this'); })}><Sparkles className="h-4 w-4" /> Mix this</button>
            <button className={item} onClick={then(() => { p.playTracks([track], 0); p.setView('none'); router.push(`/room/${newRoomCode()}?host=1`); })}><Users className="h-4 w-4" /> Start a jam</button>
            <button className={item} onClick={then(() => p.addToQueue(track))}><ListEnd className="h-4 w-4" /> Add to queue</button>
            <button className={item} onClick={() => setPick(true)}><ListPlus className="h-4 w-4" /> Add to playlist</button>
            <button className={item} onClick={then(() => { void share(); })}><Share2 className="h-4 w-4" /> Share</button>
            <Link className={item} href={artistHref(track)} onClick={then(() => p.setView('none'))}><UserRound className="h-4 w-4" /> Artist profile</Link>
            <button className={item} onClick={then(() => p.playNext(track))}><SkipForward className="h-4 w-4" /> Play next</button>
            <button className={item} onClick={then(() => toggleLike(track))}>
              <Heart className={clsx('h-4 w-4', liked && 'fill-aura-pink text-aura-pink')} /> {liked ? 'Remove from Liked' : 'Like'}
            </button>
            {inPlaylist && (
              <>
                <button className={item} onClick={then(() => moveInPlaylist(inPlaylist, track.key, -1))}><ArrowUp className="h-4 w-4" /> Move up</button>
                <button className={item} onClick={then(() => moveInPlaylist(inPlaylist, track.key, 1))}><ArrowDown className="h-4 w-4" /> Move down</button>
                <button className={item} onClick={then(() => removeFromPlaylist(inPlaylist, track.key))}><Trash2 className="h-4 w-4" /> Remove from this playlist</button>
              </>
            )}
            {track.tipUsername && <a className={item} href={tipUrl(track.tipUsername, track.id)} onClick={openPrimePay}><Gift className="h-4 w-4 text-aura-gold" /> Tip the artist</a>}
            <a className={item} href={spotifySearchUrl(`${track.title} ${track.artist}`)} target="_blank" rel="noopener noreferrer" onClick={close}><ExternalLink className="h-4 w-4" /> Find on Spotify</a>
            <a className={item} href={appleSearchUrl(`${track.title} ${track.artist}`)} target="_blank" rel="noopener noreferrer" onClick={close}><ExternalLink className="h-4 w-4" /> Find on Apple Music</a>
          </>
        );
      }}
    </DotMenu>
  );
}
