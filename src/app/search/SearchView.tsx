'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import clsx from 'clsx';
import { BadgeCheck, Search, X } from 'lucide-react';
import type { Artist, Playlist, Track } from '@/lib/types';
import { searchArtists, searchPlaylists, searchTracks, trending, type TrendTime } from '@/lib/audius';
import { searchOriginals } from '@/lib/originals';
import { GENRES } from '@/lib/vibes';
import { fmtCount } from '@/lib/format';
import { TrackRow, RowsSkeleton } from '@/components/Tracks';
import { Artwork } from '@/components/Artwork';
import { usePlayer } from '@/components/player/PlayerProvider';
import { spotifySearchUrl } from '@/lib/applemusic';

const TILE = [
  'from-amber-400 to-rose-600', 'from-fuchsia-500 to-indigo-600', 'from-violet-500 to-cyan-500', 'from-pink-400 to-red-600',
  'from-sky-400 to-blue-700', 'from-lime-300 to-emerald-600', 'from-orange-400 to-fuchsia-600', 'from-teal-300 to-cyan-700',
];

export function SearchView() {
  const params = useSearchParams();
  const p = usePlayer();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [originals, setOriginals] = useState<Track[]>([]);
  const [lists, setLists] = useState<Playlist[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => {
    try { setRecent(JSON.parse(localStorage.getItem('auralis.searches') ?? '[]')); } catch { /* none */ }
  }, []);
  const remember = (term: string) => {
    const t = term.trim();
    if (!t) return;
    const next = [t, ...recent.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 8);
    setRecent(next);
    localStorage.setItem('auralis.searches', JSON.stringify(next));
  };
  const [genre, setGenre] = useState<string | null>(params.get('genre'));
  const [time, setTime] = useState<TrendTime>('week');
  const [charts, setCharts] = useState<Track[] | null>(null);
  const reqId = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const term = q.trim();
    const id = ++reqId.current;
    const url = new URL(window.location.href);
    if (term) url.searchParams.set('q', term); else url.searchParams.delete('q');
    window.history.replaceState(null, '', url.toString());
    if (!term) {
      setTracks(null);
      setArtists([]);
      setOriginals([]);
      setLists([]);
      return;
    }
    setTracks(null);
    const t = setTimeout(async () => {
      const [tr, ar, or, pl] = await Promise.all([
        searchTracks(term, { limit: 30 }).catch(() => [] as Track[]),
        searchArtists(term, 10).catch(() => [] as Artist[]),
        searchOriginals(term),
        searchPlaylists(term).catch(() => [] as Playlist[]),
      ]);
      if (id !== reqId.current) return;
      setTracks(tr);
      setArtists(ar);
      setOriginals(or);
      setLists(pl);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    if (q.trim()) return;
    setCharts(null);
    const g = genre === 'Afrobeats' || genre === 'Amapiano' || genre === 'Gospel' ? null : genre;
    const load = genre && !g ? searchTracks(genre === 'Gospel' ? 'gospel' : genre.toLowerCase(), { limit: 40 }) : trending({ genre: g ?? undefined, time, limit: 40 });
    load.then(setCharts).catch(() => setCharts([]));
  }, [genre, time, q]);

  const searching = q.trim().length > 0;
  const all = [...originals, ...(tracks ?? [])];

  return (
    <div className="pt-2 lg:pt-0">
      <div className="sticky top-[calc(60px+env(safe-area-inset-top))] z-20 -mx-4 px-4 pb-3 pt-1 lg:static lg:mx-0 lg:px-0">
        <div className="glass-strong flex items-center gap-3 rounded-[22px] px-4 py-3.5">
          <Search className="h-5 w-5 text-soft" />
          <input ref={inputRef} autoFocus onKeyDown={(e) => e.key === 'Enter' && remember(q)} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Songs, artists, vibes…"
            className="flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted" />
          {q && <button onClick={() => { setQ(''); inputRef.current?.focus(); }} className="icon-btn h-8 w-8" aria-label="Clear"><X className="h-4 w-4" /></button>}
        </div>
        <div className="mt-2 flex flex-wrap gap-2 text-[13px]">
          <Link href="/apple-music" className="glass-pill px-3 py-1.5 text-rose-200">Apple Music: play your subscription here</Link>
          {searching && <a href={spotifySearchUrl(q)} target="_blank" rel="noopener noreferrer" className="glass-pill px-3 py-1.5 text-emerald-200">Find &ldquo;{q}&rdquo; on Spotify</a>}
        </div>
      </div>

      {searching ? (
        <div onClickCapture={() => remember(q)} className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_340px]">
          <section>
            <h2 className="h-display mb-2 px-1 text-xl">Songs</h2>
            {tracks === null ? <RowsSkeleton n={8} /> : all.length ? (
              <div className="glass rounded-[26px] p-2">{all.map((t, i) => <TrackRow key={t.key} track={t} list={all} index={i} radio />)}</div>
            ) : <p className="px-1 text-soft">No songs match &quot;{q}&quot;.</p>}
          </section>
          <section>
            {lists.length > 0 && (
              <div className="mb-6">
                <h2 className="h-display mb-2 px-1 text-xl">Playlists and albums</h2>
                <div className="space-y-2">
                  {lists.slice(0, 6).map((pl) => (
                    <Link key={pl.id} href={`/playlist/${pl.id}`} className="glass flex items-center gap-3 rounded-[20px] p-2.5 transition hover:bg-white/[0.08]">
                      <Artwork src={pl.artwork} seed={pl.id} className="h-14 w-14" rounded="rounded-2xl" />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{pl.title}</span>
                        <span className="block truncate text-sm text-soft">{pl.trackCount} songs · {pl.owner}</span>
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
            <h2 className="h-display mb-2 px-1 text-xl">Artists</h2>
            <div className="space-y-2">
              {artists.map((a) => (
                <Link key={a.id} href={`/artist/${a.handle}`} className="glass flex items-center gap-3 rounded-[20px] p-2.5 transition hover:bg-white/[0.08]">
                  <Artwork src={a.avatar} seed={a.handle} className="h-14 w-14" rounded="rounded-full" />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1 truncate font-semibold">{a.name}{a.verified && <BadgeCheck className="h-4 w-4 text-aura-cyan" />}</span>
                    <span className="block truncate text-sm text-soft">{fmtCount(a.followers)} followers</span>
                  </span>
                </Link>
              ))}
              {tracks !== null && !artists.length && <p className="px-1 text-sm text-soft">No artists found.</p>}
            </div>
          </section>
        </div>
      ) : (
        <>
          {recent.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 px-1">
              <span className="eyebrow">Recent</span>
              {recent.map((r) => <button key={r} className="glass-pill px-3 py-1.5 text-xs" onClick={() => setQ(r)}>{r}</button>)}
              <button className="text-xs text-muted hover:text-white" onClick={() => { setRecent([]); localStorage.removeItem('auralis.searches'); }}>Clear</button>
            </div>
          )}
          <h2 className="h-display mb-3 mt-5 px-1 text-xl">Browse by sound</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {GENRES.slice(0, 15).map((g, i) => (
              <button key={g} onClick={() => setGenre(genre === g ? null : g)}
                className={clsx('relative h-24 overflow-hidden rounded-[22px] p-4 text-left transition hover:scale-[1.02]', genre === g && 'ring-2 ring-white')}>
                <span className={clsx('absolute inset-0 bg-gradient-to-br opacity-80', TILE[i % TILE.length])} />
                <span className="absolute inset-0 bg-[radial-gradient(120%_80%_at_0%_0%,rgba(255,255,255,.35),transparent_50%)]" />
                <span className="absolute -bottom-6 -right-6 h-20 w-20 rounded-full border-[10px] border-white/20" />
                <span className="relative font-display text-lg font-bold drop-shadow">{g}</span>
              </button>
            ))}
          </div>

          <div className="mt-9 flex flex-wrap items-end justify-between gap-3 px-1">
            <div>
              <h2 className="h-display text-2xl">{genre ? `${genre} chart` : 'World chart'}</h2>
              <p className="text-[13px] text-soft">The most played on the open music network</p>
            </div>
            <div className="glass-pill p-1">
              {(['week', 'month', 'year', 'allTime'] as TrendTime[]).map((t) => (
                <button key={t} onClick={() => setTime(t)} className={clsx('rounded-full px-3 py-1 text-xs font-semibold transition', time === t ? 'bg-white text-black' : 'text-soft hover:text-white')}>
                  {t === 'allTime' ? 'All time' : `This ${t}`}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3">
            {charts === null ? <RowsSkeleton n={10} /> : charts.length ? (
              <div className="glass rounded-[26px] p-2">
                <div className="flex justify-end px-2 pb-1 pt-1">
                  <button className="btn-light px-4 py-1.5 text-xs" onClick={() => p.playTracks(charts, 0)}>Play all</button>
                </div>
                {charts.map((t, i) => <TrackRow key={t.key} track={t} list={charts} index={i} showIndex radio />)}
              </div>
            ) : <p className="px-1 text-soft">Nothing here yet. Try another sound.</p>}
          </div>
        </>
      )}
    </div>
  );
}
