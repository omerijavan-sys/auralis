'use client';
import { BookmarkCheck, BookmarkPlus, Download, ListEnd, Share2 } from 'lucide-react';
import clsx from 'clsx';
import type { Track } from '@/lib/types';
import { savePlaylist, unsavePlaylist, useLibrary } from '@/lib/library';
import { download, useDownloads } from '@/lib/downloads';
import { usePlayer } from './player/PlayerProvider';

/** What you can do with a whole list of songs. `from` is set on a playlist that can be kept in the library. */
export function PlaylistActions({ title, tracks, from }: { title: string; tracks: Track[]; from?: { id: string; owner: string; artwork: string | null } }) {
  const p = usePlayer();
  const lib = useLibrary();
  const dl = useDownloads();
  const saved = !!from && lib.playlists.some((x) => x.from?.id === from.id);
  const missing = tracks.filter((t) => !dl.items.some((d) => d.key === t.key));
  const saving = Object.keys(dl.busy).length > 0;

  async function all() {
    let failed = 0;
    for (const t of missing) await download(t).catch(() => { failed++; });
    p.notify(failed ? `${failed} songs couldn’t be downloaded` : 'Playlist downloaded');
  }
  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else { await navigator.clipboard.writeText(url); p.notify('Link copied'); }
    } catch { /* cancelled */ }
  }
  if (!tracks.length) return null;
  return (
    <>
      {from && (
        <button className={clsx('btn-glass', saved && 'text-aura-cyan')} onClick={() => {
          if (saved) { unsavePlaylist(from.id); p.notify('Removed from your library'); }
          else { savePlaylist(title, tracks, from); p.notify(`All ${tracks.length} songs added to your library`); }
        }}>
          {saved ? <BookmarkCheck className="h-4 w-4" /> : <BookmarkPlus className="h-4 w-4" />} {saved ? 'In your library' : 'Add to library'}
        </button>
      )}
      <button className="btn-glass" onClick={() => p.addAllToQueue(tracks)}><ListEnd className="h-4 w-4" /> Queue all</button>
      {missing.length > 0 && <button className="btn-glass" disabled={saving} onClick={all}><Download className="h-4 w-4" /> {saving ? 'Downloading…' : 'Download all'}</button>}
      {from && <button className="btn-glass h-11 w-11 p-0" onClick={share} aria-label="Share playlist"><Share2 className="h-4 w-4" /></button>}
    </>
  );
}
