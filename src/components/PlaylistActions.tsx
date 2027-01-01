'use client';
import { BookmarkCheck, BookmarkPlus, CheckCircle2, Download, ListEnd, Loader2, Share2 } from 'lucide-react';
import type { Track } from '@/lib/types';
import { editPlaylist, savePlaylist, setLikedOffline, unsavePlaylist, useLibrary } from '@/lib/library';
import { useDownloads } from '@/lib/downloads';
import { usePlayer } from './player/PlayerProvider';
import { RoundButton } from './RoundButton';

type From = { id: string; owner: string; artwork: string | null };

/**
 * Keeps a list offline. Once on, songs added to it later download by themselves (see AutoDownload).
 * `playlistId` is a playlist in the library, `from` a catalogue playlist, `liked` the Liked songs.
 */
export function OfflineButton({ tracks, playlistId, from, title, liked }: { tracks: Track[]; playlistId?: string; from?: From; title: string; liked?: boolean }) {
  const p = usePlayer();
  const lib = useLibrary();
  const dl = useDownloads();
  const mine = lib.playlists.find((x) => (playlistId ? x.id === playlistId : !!from && x.from?.id === from.id));
  const on = liked ? !!lib.likedOffline : !!mine?.offline;
  const done = tracks.filter((t) => dl.items.some((d) => d.key === t.key)).length;
  const all = done === tracks.length && tracks.length > 0;
  const working = on && !all && tracks.some((t) => dl.busy[t.key] !== undefined);

  function press() {
    const turnOn = !on || !all;
    if (liked) setLikedOffline(turnOn);
    else if (mine) editPlaylist(mine.id, { offline: turnOn });
    else if (from) savePlaylist(title, tracks, from, true);
    if (turnOn) {
      window.dispatchEvent(new Event('auralis:download-again'));
      p.notify(all ? 'New songs here will download by themselves' : `Downloading ${tracks.length - done} songs. New ones will follow.`);
    } else p.notify('New songs here won’t download by themselves. Downloaded ones are kept.');
  }

  return (
    <RoundButton label={on ? (all ? 'Downloaded. Turn off automatic downloads' : 'Downloading. Press to retry') : 'Download the whole list'} active={on} onClick={press}>
      {working ? <Loader2 className="h-5 w-5 animate-spin" /> : on && all ? <CheckCircle2 className="h-5 w-5" /> : <Download className="h-5 w-5" />}
    </RoundButton>
  );
}

export async function shareLink(title: string, url: string, notify: (m: string) => void) {
  try {
    if (navigator.share) await navigator.share({ title, url });
    else { await navigator.clipboard.writeText(url); notify('Link copied'); }
  } catch { /* cancelled */ }
}

/** The round buttons for a whole list of songs. `from` is set on a catalogue playlist that can be kept in the library. */
export function PlaylistActions({ title, tracks, from, playlistId }: { title: string; tracks: Track[]; from?: From; playlistId?: string }) {
  const p = usePlayer();
  const lib = useLibrary();
  const saved = !!from && lib.playlists.some((x) => x.from?.id === from.id);
  if (!tracks.length) return null;
  return (
    <>
      {from && (
        <RoundButton label={saved ? 'In your library. Remove' : 'Add to library'} active={saved} onClick={() => {
          if (saved) { unsavePlaylist(from.id); p.notify('Removed from your library'); }
          else { savePlaylist(title, tracks, from); p.notify(`All ${tracks.length} songs added to your library`); }
        }}>
          {saved ? <BookmarkCheck className="h-5 w-5" /> : <BookmarkPlus className="h-5 w-5" />}
        </RoundButton>
      )}
      <OfflineButton title={title} tracks={tracks} from={from} playlistId={playlistId} />
      <RoundButton label="Add all to queue" onClick={() => p.addAllToQueue(tracks)}><ListEnd className="h-5 w-5" /></RoundButton>
      {from && <RoundButton label="Share playlist" onClick={() => shareLink(title, window.location.href, p.notify)}><Share2 className="h-5 w-5" /></RoundButton>}
    </>
  );
}
