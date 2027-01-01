'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import clsx from 'clsx';
import { Clock, Download, Heart, ListMusic, Plus, UserRound } from 'lucide-react';
import { createPlaylist, useLibrary } from '@/lib/library';
import { download, useDownloads } from '@/lib/downloads';
import { TrackRow } from '@/components/Tracks';
import { Artwork } from '@/components/Artwork';
import { usePlayer } from '@/components/player/PlayerProvider';
import { useAuth } from '@/components/AuthProvider';

type Tab = 'liked' | 'downloads' | 'playlists' | 'artists' | 'history';

export function LibraryView() {
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>((params.get('tab') as Tab) || 'liked');
  const lib = useLibrary();
  const p = usePlayer();
  const { me } = useAuth();
  const history = lib.history.map((h) => h.track);
  const dl = useDownloads();
  const saved = dl.items.map((d) => d.track);
  const mb = Math.round(dl.items.reduce((n, d) => n + d.size, 0) / 1048576);
  const missing = lib.liked.filter((t) => !dl.items.some((d) => d.key === t.key));
  const saving = Object.keys(dl.busy).length > 0;
  async function downloadLiked() {
    let failed = 0;
    for (const t of missing) await download(t).catch(() => { failed++; });
    p.notify(failed ? `${failed} of your liked songs couldn’t be downloaded` : 'Liked songs downloaded');
  }

  const tabs: { id: Tab; label: string; icon: typeof Heart; n: number }[] = [
    { id: 'liked', label: 'Liked', icon: Heart, n: lib.liked.length },
    { id: 'downloads', label: 'Downloads', icon: Download, n: dl.items.length },
    { id: 'playlists', label: 'Playlists', icon: ListMusic, n: lib.playlists.length },
    { id: 'artists', label: 'Artists', icon: UserRound, n: lib.followed.length },
    { id: 'history', label: 'History', icon: Clock, n: lib.history.length },
  ];

  return (
    <div className="pt-2 lg:pt-0">
      <div className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <h1 className="h-display text-4xl">Your library</h1>
          <p className="mt-1 text-sm text-soft">{me ? 'Backed up to your Primegram account.' : 'Saved on this device. Sign in to keep it on every phone.'}</p>
        </div>
        <button className="btn-glass" onClick={() => { const name = prompt('Playlist name'); if (name) createPlaylist(name); setTab('playlists'); }}>
          <Plus className="h-4 w-4" /> New playlist
        </button>
      </div>

      <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto">
        {tabs.map(({ id, label, icon: Icon, n }) => (
          <button key={id} onClick={() => setTab(id)}
            className={clsx('glass-pill shrink-0', tab === id && 'border-transparent bg-white text-black hover:bg-white')}>
            <Icon className="h-4 w-4" /> {label} <span className={clsx('text-xs', tab === id ? 'text-black/60' : 'text-muted')}>{n}</span>
          </button>
        ))}
      </div>

      <div className="mt-5">
        {tab === 'liked' && (lib.liked.length ? (
          <>
            <div className="glass relative mb-4 flex items-center gap-5 overflow-hidden rounded-[28px] p-5">
              <span aria-hidden className="absolute -left-10 -top-16 h-56 w-56 rounded-full bg-gradient-to-br from-pink-500 to-violet-600 opacity-60 blur-[60px]" />
              <span className="relative flex h-20 w-20 items-center justify-center rounded-[22px] bg-gradient-to-br from-pink-400 via-fuchsia-500 to-violet-600 shadow-[0_10px_40px_-8px_rgba(236,72,153,.8)]"><Heart className="h-9 w-9 fill-white" /></span>
              <div className="relative flex-1"><p className="h-display text-2xl">Liked songs</p><p className="text-sm text-soft">{lib.liked.length} songs</p></div>
              {missing.length > 0 && (
                <button className="btn-glass relative" disabled={saving} onClick={downloadLiked} aria-label="Download liked songs"><Download className="h-4 w-4" /><span className="hidden sm:inline">{saving ? 'Downloading…' : 'Download'}</span></button>
              )}
              <button className="btn-light relative" onClick={() => p.playTracks(lib.liked, 0)}>Play</button>
            </div>
            <div className="glass rounded-[26px] p-2">{lib.liked.map((t, i) => <TrackRow key={t.key} track={t} list={lib.liked} index={i} />)}</div>
          </>
        ) : <Empty icon={Heart} title="No liked songs yet" text="Tap the heart on any song and it lands here." />)}

        {tab === 'downloads' && (saved.length ? (
          <>
            <div className="mb-3 flex items-center justify-between gap-3 px-1">
              <p className="text-sm text-soft">{saved.length} {saved.length === 1 ? 'song' : 'songs'} · {mb || 'under 1'} MB kept in the app. They play without internet.</p>
              <button className="btn-light shrink-0" onClick={() => p.playTracks(saved, 0)}>Play all</button>
            </div>
            <div className="glass rounded-[26px] p-2">{saved.map((t, i) => <TrackRow key={t.key} track={t} list={saved} index={i} />)}</div>
          </>
        ) : <Empty icon={Download} title="No downloads yet" text="Use Download on a song to keep it in the app and play it without internet." />)}

        {tab === 'playlists' && (lib.playlists.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {lib.playlists.map((pl) => (
              <Link key={pl.id} href={`/library/${pl.id}`} className="glass rounded-[22px] p-2 transition hover:-translate-y-1">
                <Mosaic tracks={pl.tracks} seed={pl.id} />
                <p className="truncate px-1 pt-2.5 font-semibold">{pl.title}</p>
                <p className="px-1 pb-1 text-xs text-soft">{pl.tracks.length} songs</p>
              </Link>
            ))}
          </div>
        ) : <Empty icon={ListMusic} title="No playlists yet" text="Make one here, or use Add to playlist on any song." />)}

        {tab === 'artists' && (lib.followed.length ? (
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {lib.followed.map((a) => (
              <Link key={`${a.source}:${a.handle}`} href={a.source === 'auralis' ? `/a/${a.handle}` : `/artist/${a.handle}`} className="group text-center">
                <Artwork src={a.avatar} seed={a.handle} className="mx-auto w-full max-w-[120px] ring-2 ring-white/10 transition group-hover:ring-aura-violet" rounded="rounded-full" />
                <p className="mt-2 truncate text-sm font-semibold">{a.name}</p>
              </Link>
            ))}
          </div>
        ) : <Empty icon={UserRound} title="No artists followed" text="Follow artists from their page to keep them close." />)}

        {tab === 'history' && (history.length ? (
          <div className="glass rounded-[26px] p-2">{history.slice(0, 100).map((t, i) => <TrackRow key={`${t.key}-${i}`} track={t} list={history} index={i} />)}</div>
        ) : <Empty icon={Clock} title="Nothing played yet" text="Your listening history shows up here." />)}
      </div>
    </div>
  );
}

export function Mosaic({ tracks, seed, className }: { tracks: { artwork: string | null; key: string }[]; seed: string; className?: string }) {
  const arts = tracks.slice(0, 4);
  if (arts.length < 4) return <Artwork src={arts[0]?.artwork} seed={seed} className={clsx('w-full', className)} rounded="rounded-[16px]" />;
  return (
    <div className={clsx('grid aspect-square w-full grid-cols-2 overflow-hidden rounded-[16px]', className)}>
      {arts.map((t) => <Artwork key={t.key} src={t.artwork} seed={t.key} className="h-full w-full" rounded="rounded-none" />)}
    </div>
  );
}

function Empty({ icon: Icon, title, text }: { icon: typeof Heart; title: string; text: string }) {
  return (
    <div className="glass mx-auto mt-6 max-w-md rounded-[28px] p-8 text-center">
      <Icon className="mx-auto h-10 w-10 text-aura-violet" />
      <p className="h-display mt-3 text-xl">{title}</p>
      <p className="mt-1 text-sm text-soft">{text}</p>
      <Link href="/" className="btn-light mt-5">Find music</Link>
    </div>
  );
}
