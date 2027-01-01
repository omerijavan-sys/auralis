'use client';
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { CheckCircle2, Download, Loader2 } from 'lucide-react';
import type { Track } from '@/lib/types';
import { download, removeDownload, useDownloads } from '@/lib/downloads';
import { useLibrary } from '@/lib/library';
import { usePlayer } from './player/PlayerProvider';

/** The download mark on a song: arrow, progress, or a tick once it's kept. */
export function DownloadButton({ track, className }: { track: Track; className?: string }) {
  const p = usePlayer();
  const dl = useDownloads();
  const saved = dl.items.some((d) => d.key === track.key);
  const busy = dl.busy[track.key] !== undefined;
  return (
    <button
      className={clsx('icon-btn h-9 w-9 shrink-0', saved ? 'text-aura-cyan' : 'text-soft', className)}
      aria-label={saved ? 'Remove download' : busy ? 'Downloading' : 'Download'} title={saved ? 'Downloaded' : 'Download'}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        if (busy) return;
        if (saved) { if (confirm(`Remove the download of ${track.title}?`)) removeDownload(track.key).then(() => p.notify('Download removed')); return; }
        p.notify('Downloading…');
        download(track).then(() => p.notify(`Downloaded ${track.title}`), (x: Error) => p.notify(x.message));
      }}
    >
      {busy ? <Loader2 className="h-[18px] w-[18px] animate-spin" /> : saved ? <CheckCircle2 className="h-[18px] w-[18px]" /> : <Download className="h-[18px] w-[18px]" />}
    </button>
  );
}

/** Downloads whatever is missing from playlists and Liked songs that are marked to be kept offline. */
export function AutoDownload() {
  const lib = useLibrary();
  const dl = useDownloads();
  const p = usePlayer();
  const notify = useRef(p.notify);
  notify.current = p.notify;
  const failed = useRef(new Set<string>());
  const working = useRef(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    const again = () => { failed.current.clear(); setRound((r) => r + 1); };
    window.addEventListener('online', again);
    window.addEventListener('auralis:download-again', again);
    return () => { window.removeEventListener('online', again); window.removeEventListener('auralis:download-again', again); };
  }, []);

  useEffect(() => {
    if (working.current || !navigator.onLine) return;
    const wanted = [...(lib.likedOffline ? lib.liked : []), ...lib.playlists.filter((x) => x.offline).flatMap((x) => x.tracks)];
    const next = wanted.find((t) => !failed.current.has(t.key) && !dl.items.some((d) => d.key === t.key) && dl.busy[t.key] === undefined);
    if (!next) return;
    working.current = true;
    download(next)
      .catch(() => { failed.current.add(next.key); notify.current(`Couldn’t download ${next.title}`); })
      .finally(() => { working.current = false; setRound((r) => r + 1); });
  }, [lib, dl.items, dl.busy, round]);

  return null;
}
