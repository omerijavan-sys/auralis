'use client';
import clsx from 'clsx';
import { BadgeCheck, Gift, MapPin, Play, Shuffle, UserCheck, UserPlus } from 'lucide-react';
import type { Artist, Track } from '@/lib/types';
import { fmtCount } from '@/lib/format';
import { toggleFollow, useLibrary } from '@/lib/library';
import { openPrimePay, tipUrl } from '@/lib/primepay';
import { usePlayer } from './player/PlayerProvider';
import { Artwork } from './Artwork';
import { TrackRow } from './Tracks';

export function ArtistView({ artist, tracks }: { artist: Artist; tracks: Track[] }) {
  const p = usePlayer();
  const lib = useLibrary();
  const following = lib.followed.some((f) => f.handle === artist.handle && f.source === artist.source);
  const totalPlays = tracks.reduce((n, t) => n + (t.plays ?? 0), 0);
  return (
    <div className="pt-2 lg:pt-0">
      <section className="glass relative overflow-hidden rounded-[32px]">
        <div className="absolute inset-0">
          <img src={artist.cover ?? artist.avatar ?? ''} alt="" className="h-full w-full object-cover opacity-50 blur-[2px]" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-transparent" />
        </div>
        <div className="relative flex flex-col items-start gap-5 p-6 pt-24 sm:flex-row sm:items-end sm:p-9 sm:pt-32">
          <div className="relative">
            <span className="absolute -inset-2 rounded-full bg-gradient-to-br from-aura-violet via-aura-pink to-aura-cyan opacity-70 blur-xl" />
            <Artwork src={artist.avatar} seed={artist.handle} className="relative h-32 w-32 ring-4 ring-white/15 sm:h-40 sm:w-40" rounded="rounded-full" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="eyebrow">{artist.source === 'auralis' ? 'Auralis artist' : 'Artist'}</p>
            <h1 className="h-display mt-2 flex min-w-0 items-center gap-2 text-4xl sm:gap-3 sm:text-6xl">
              <span className="truncate">{artist.name}</span>
              {artist.verified && (
                <span className="relative inline-flex shrink-0" title="Verified artist">
                  <span aria-hidden className="absolute inset-0 rounded-full bg-aura-cyan/50 blur-md" />
                  <BadgeCheck aria-hidden className="relative h-7 w-7 text-aura-cyan sm:h-9 sm:w-9" />
                  <span className="sr-only">Verified artist</span>
                </span>
              )}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-soft">
              <span>{fmtCount(artist.followers)} followers</span>
              {totalPlays > 0 && <span>· {fmtCount(totalPlays)} plays</span>}
              {artist.location && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {artist.location}</span>}
            </p>
          </div>
        </div>
        <div className="relative flex flex-wrap items-center gap-3 px-6 pb-6 sm:px-9">
          <button onClick={() => p.playTracks(tracks, 0)} disabled={!tracks.length} className="btn-aura h-14 w-14 p-0" aria-label="Play">
            <Play className="ml-0.5 h-6 w-6 fill-white" />
          </button>
          <button onClick={() => p.playTracks([...tracks].sort(() => Math.random() - 0.5), 0)} disabled={!tracks.length} className="btn-glass h-12 w-12 p-0" aria-label="Shuffle"><Shuffle className="h-5 w-5" /></button>
          <button onClick={() => toggleFollow({ handle: artist.handle, name: artist.name, avatar: artist.avatar, source: artist.source })}
            className={clsx('btn-glass', following && 'text-aura-cyan')}>
            {following ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />} {following ? 'Following' : 'Follow'}
          </button>
          {artist.tipUsername && (
            <a href={tipUrl(artist.tipUsername)} onClick={openPrimePay} className="btn bg-gradient-to-r from-amber-300 to-rose-500 text-black shadow-[0_0_30px_-6px_rgba(251,191,36,.8)]">
              <Gift className="h-4 w-4" /> Tip with Prime Pay
            </a>
          )}
        </div>
      </section>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_320px]">
        <section>
          <h2 className="h-display mb-3 px-1 text-2xl">Popular</h2>
          {tracks.length ? (
            <div className="glass rounded-[26px] p-2">{tracks.map((t, i) => <TrackRow key={t.key} track={t} list={tracks} index={i} showIndex />)}</div>
          ) : <p className="px-1 text-soft">No songs yet.</p>}
        </section>
        {artist.bio && (
          <aside>
            <h2 className="h-display mb-3 px-1 text-2xl">About</h2>
            <div className="glass whitespace-pre-line rounded-[26px] p-5 text-sm leading-relaxed text-soft">{artist.bio}</div>
          </aside>
        )}
      </div>
    </div>
  );
}

export function NotFoundCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="glass mx-auto mt-16 max-w-md rounded-[28px] p-8 text-center">
      <p className="h-display text-2xl">{title}</p>
      <p className="mt-2 text-soft">{text}</p>
    </div>
  );
}
