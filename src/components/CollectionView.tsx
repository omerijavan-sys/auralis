'use client';
import { Play, Shuffle } from 'lucide-react';
import type { Track } from '@/lib/types';
import { fmtTime } from '@/lib/format';
import { usePlayer } from './player/PlayerProvider';
import { Artwork } from './Artwork';
import { TrackRow } from './Tracks';

export function CollectionView({ kicker, title, by, artwork, seed, description, tracks, actions, cover, playlistId, banner }: {
  kicker: string; title: string; by?: string; artwork?: string | null; seed: string; description?: string | null; tracks: Track[];
  actions?: React.ReactNode; cover?: React.ReactNode; playlistId?: string; banner?: string;
}) {
  const p = usePlayer();
  const total = tracks.reduce((n, t) => n + t.duration, 0);
  return (
    <div className="pt-2 lg:pt-0">
      <section className="glass relative overflow-hidden rounded-[32px] p-6 sm:p-9">
        <div aria-hidden className="absolute -left-20 -top-20 h-80 w-80 rounded-full opacity-60 blur-[90px]" style={{ background: 'radial-gradient(circle, rgba(var(--c1),.9), transparent 70%)' }} />
        {banner && (
          <>
            <img src={banner} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/60 to-black/25" />
          </>
        )}
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end">
          {cover ?? <Artwork src={artwork} seed={seed} className="h-44 w-44 shadow-[0_24px_60px_-10px_rgba(0,0,0,.8)] sm:h-56 sm:w-56" rounded="rounded-[26px]" />}
          <div className="min-w-0">
            <p className="eyebrow">{kicker}</p>
            <h1 className="h-display mt-2 text-4xl sm:text-5xl">{title}</h1>
            {description && <p className="mt-2 line-clamp-2 max-w-xl text-sm text-soft">{description}</p>}
            <p className="mt-2 text-sm text-soft">{by ? `${by} · ` : ''}{tracks.length} songs{total ? ` · ${Math.round(total / 60)} min` : ''}</p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button onClick={() => p.playTracks(tracks, 0)} disabled={!tracks.length} className="btn-aura h-14 w-14 p-0" aria-label="Play"><Play className="ml-0.5 h-6 w-6 fill-white" /></button>
              <button onClick={() => p.playTracks([...tracks].sort(() => Math.random() - 0.5), 0)} disabled={!tracks.length} className="btn-glass h-12 w-12 p-0" aria-label="Shuffle"><Shuffle className="h-5 w-5" /></button>
              {actions}
            </div>
          </div>
        </div>
      </section>
      <div className="mt-6">
        {tracks.length ? (
          <div className="glass rounded-[26px] p-2">{tracks.map((t, i) => <TrackRow key={`${t.key}-${i}`} track={t} list={tracks} index={i} showIndex inPlaylist={playlistId} />)}</div>
        ) : <p className="px-1 text-soft">No songs here yet.</p>}
      </div>
      <span hidden>{fmtTime(total)}</span>
    </div>
  );
}
