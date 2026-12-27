'use client';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ExternalLink, Loader2, LogOut, Music2, Pause, Play, Search } from 'lucide-react';
import clsx from 'clsx';
import { Artwork } from '@/components/Artwork';
import { appleControls, connectApple, disconnectApple, playApple, searchApple, spotifySearchUrl, startApple, useApple, type AppleSong } from '@/lib/applemusic';
import { androidPlayer } from '@/lib/android';
import { fmtTime } from '@/lib/format';

/** Apple Music on Auralis: listeners with their own Apple Music subscription play full songs here. */
export default function AppleMusicPage() {
  const am = useApple();
  const [inApp, setInApp] = useState(false);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [songs, setSongs] = useState<AppleSong[]>([]);

  useEffect(() => { setInApp(!!androidPlayer()); void startApple(); }, []);

  async function find(e?: React.FormEvent) {
    e?.preventDefault();
    if (!q.trim()) return;
    setBusy(true);
    try { setSongs(await searchApple(q)); } catch { setSongs([]); } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-4xl pt-2 lg:pt-6">
      <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass relative overflow-hidden rounded-[32px] p-7 sm:p-10">
        <div aria-hidden className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-gradient-to-br from-rose-400 via-fuchsia-500 to-red-500 opacity-50 blur-[90px]" />
        <p className="eyebrow relative">Bring your own music</p>
        <h1 className="h-display relative mt-2 text-4xl sm:text-5xl">Apple Music <span className="text-aura">on Auralis</span></h1>
        <p className="relative mt-3 max-w-xl text-soft">
          Have Apple Music? Sign in and play any of its songs in full, right here, next to everything on Auralis. Apple Music songs play through Apple&rsquo;s own player and stay on your Apple Music subscription.
        </p>

        {am.status === 'off' ? (
          <p className="relative mt-6 rounded-2xl bg-white/[0.06] px-4 py-3 text-sm text-soft">Apple Music is coming to Auralis soon.</p>
        ) : am.status === 'error' ? (
          <p className="relative mt-6 rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{am.error ?? 'Apple Music could not start.'} Try again in a moment.</p>
        ) : inApp ? (
          <p className="relative mt-6 rounded-2xl bg-white/[0.06] px-4 py-3 text-sm text-soft">In the Auralis app, Apple Music songs open in the Apple Music app. On the web, at auralis.auroraprime.co.ke, they play right inside Auralis.</p>
        ) : am.authorized ? (
          <button className="btn-light relative mt-6" onClick={() => void disconnectApple()}><LogOut className="h-4 w-4" /> Disconnect Apple Music</button>
        ) : (
          <button className="btn-aura relative mt-6 px-6 py-3" disabled={am.status !== 'ready'} onClick={() => void connectApple()}>
            {am.status === 'ready' ? <Music2 className="h-5 w-5" /> : <Loader2 className="h-5 w-5 animate-spin" />} Sign in with Apple Music
          </button>
        )}
      </motion.section>

      {am.status === 'ready' && (
        <section className="mt-8">
          <form onSubmit={find} className="glass flex items-center gap-2 rounded-[22px] p-2">
            <Search className="ml-2 h-5 w-5 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Apple Music" className="min-w-0 flex-1 bg-transparent px-1 py-2 text-[15px] outline-none placeholder:text-muted" />
            <button className="btn-light px-4 py-2" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search'}</button>
          </form>
          {!am.authorized && !inApp && songs.length > 0 && (
            <p className="mt-3 text-sm text-soft">Sign in with Apple Music to play these songs in full.</p>
          )}
          <ul className="mt-4 space-y-1">
            {songs.map((s, i) => {
              const current = am.now?.id === s.id;
              return (
                <li key={s.id} className={clsx('flex items-center gap-3 rounded-2xl p-2 transition hover:bg-white/[0.05]', current && 'bg-white/[0.07]')}>
                  <Artwork src={s.artwork} seed={`am:${s.id}`} className="h-12 w-12" rounded="rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <p className={clsx('truncate font-semibold', current && 'text-aura')}>{s.title}</p>
                    <p className="truncate text-sm text-soft">{s.artist}<span className="text-muted"> · Apple Music</span></p>
                  </div>
                  <span className="hidden text-xs text-muted sm:block">{fmtTime(s.duration)}</span>
                  {inApp ? (
                    s.url && <a href={s.url} className="btn-light px-3 py-2 text-sm"><ExternalLink className="h-4 w-4" /> Apple Music</a>
                  ) : am.authorized ? (
                    <button className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black" aria-label={current && am.playing ? 'Pause' : 'Play'}
                      onClick={() => (current ? appleControls.toggle() : void playApple(songs.map((x) => x.id), i))}>
                      {current && am.playing ? <Pause className="h-4 w-4 fill-black" /> : <Play className="ml-0.5 h-4 w-4 fill-black" />}
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="glass mt-8 rounded-[26px] p-6">
        <h2 className="font-display text-lg font-bold">What about Spotify?</h2>
        <p className="mt-2 text-sm text-soft">
          Spotify doesn&rsquo;t let other music apps play its songs next to their own music, so Spotify songs can&rsquo;t play inside Auralis. Every song&rsquo;s menu has &ldquo;Find on Spotify&rdquo; to open it in Spotify instead.
        </p>
        {q.trim() && <a href={spotifySearchUrl(q)} target="_blank" rel="noopener noreferrer" className="btn-light mt-4 inline-flex px-4 py-2 text-sm"><ExternalLink className="h-4 w-4" /> Find &ldquo;{q}&rdquo; on Spotify</a>}
      </section>
    </div>
  );
}
