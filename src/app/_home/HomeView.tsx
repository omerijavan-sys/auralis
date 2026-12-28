'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { motion } from 'framer-motion';
import { ArrowRight, Gift, Mic2, Play, Radio, Sparkles, Users } from 'lucide-react';
import type { Playlist, Track } from '@/lib/types';
import { VIBES } from '@/lib/vibes';
import { greeting, fmtCount } from '@/lib/format';
import { listOriginals } from '@/lib/originals';
import { trending } from '@/lib/audius';
import { useLibrary } from '@/lib/library';
import { usePlayer } from '@/components/player/PlayerProvider';
import { useAuth } from '@/components/AuthProvider';
import { Rail, RailSkeleton, TrackCard } from '@/components/Tracks';
import { Artwork } from '@/components/Artwork';
import { newRoomCode } from '@/lib/rooms';

export function HomeView({ world: initialWorld, africa, playlists }: { world: Track[]; africa: Track[]; playlists: Playlist[] }) {
  const p = usePlayer();
  const { me } = useAuth();
  const lib = useLibrary();
  const [world, setWorld] = useState(initialWorld);
  const [originals, setOriginals] = useState<Track[] | null>(null);
  const [hello, setHello] = useState('Welcome');

  useEffect(() => {
    setHello(greeting());
    listOriginals({ order: 'new', limit: 20 }).then(setOriginals);
    // The server render may have missed the catalogue: try again from the phone.
    if (!initialWorld.length) trending({ time: 'week', limit: 30 }).then(setWorld).catch(() => undefined);
  }, [initialWorld.length]);

  const recent = dedupe(lib.history.map((h) => h.track)).slice(0, 12);
  const hero = VIBES[0];
  const firstName = me?.name.split(' ')[0];

  return (
    <div className="pt-2 lg:pt-0">
      {/* Hero */}
      <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
        className="glass relative overflow-hidden rounded-[32px] p-6 sm:p-9">
        <div aria-hidden className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-gradient-to-br from-amber-400 via-rose-500 to-fuchsia-600 opacity-50 blur-[80px]" />
        <div aria-hidden className="absolute -bottom-32 right-40 h-72 w-72 rounded-full bg-gradient-to-br from-cyan-400 to-indigo-600 opacity-40 blur-[90px]" />
        <div className="relative flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <p className="eyebrow">{hello}{firstName ? `, ${firstName}` : ''}</p>
            <h1 className="h-display mt-3 text-[40px] leading-[1.02] sm:text-[60px]">
              Music with an <span className="text-aura">aura.</span>
            </h1>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-soft">
              The world&apos;s independent music, African artists first. Tip the people you love straight from the song, and listen together live.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button onClick={() => p.playVibe(hero)} className="btn-aura px-6 py-3 text-[15px]">
                <Radio className="h-4 w-4" /> Start {hero.label} radio
              </button>
              <Link href={`/room/${newRoomCode()}?host=1`} className="btn-glass px-5 py-3 text-[15px]">
                <Users className="h-4 w-4" /> Listen together
              </Link>
            </div>
          </div>
          {world[0] && (
            <button onClick={() => p.playTracks(world, 0)} className="group relative flex items-center gap-4 rounded-[24px] bg-black/25 p-3 pr-5 text-left backdrop-blur-xl transition hover:bg-black/35 lg:w-[360px]">
              <div className="relative">
                <Artwork src={world[0].artwork} seed={world[0].key} className="h-20 w-20 shadow-[0_10px_40px_rgba(0,0,0,.5)]" rounded="rounded-[18px]" />
                <span className="absolute inset-0 flex items-center justify-center rounded-[18px] bg-black/30 opacity-0 transition group-hover:opacity-100"><Play className="h-7 w-7 fill-white" /></span>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-aura-gold">#1 in the world this week</p>
                <p className="mt-1 truncate text-lg font-bold">{world[0].title}</p>
                <p className="truncate text-sm text-soft">{world[0].artist} · {fmtCount(world[0].plays)} plays</p>
              </div>
            </button>
          )}
        </div>
      </motion.section>

      {/* Vibe Radio */}
      <section className="mt-9">
        <div className="mb-3.5 flex items-end justify-between px-1">
          <div>
            <h2 className="h-display text-[21px] sm:text-2xl">Vibe Radio</h2>
            <p className="mt-0.5 text-[13px] text-soft">Pick a feeling. It plays forever, and never repeats.</p>
          </div>
        </div>
        <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:-mx-1 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-1 lg:grid-cols-5">
          {VIBES.map((v, i) => {
            const on = p.vibe?.id === v.id;
            return (
              <motion.button key={v.id} onClick={() => p.playVibe(v)} whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }}
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                className={clsx('glass group relative h-[112px] w-[150px] shrink-0 snap-start overflow-hidden rounded-[24px] p-4 text-left sm:w-auto', on && 'ring-2 ring-white/40')}>
                <span aria-hidden className={clsx('absolute -bottom-10 -right-8 h-28 w-28 rounded-full bg-gradient-to-br opacity-80 blur-[22px] transition group-hover:scale-125', v.gradient)} />
                <span aria-hidden className={clsx('absolute bottom-3 right-3 h-10 w-10 rounded-full bg-gradient-to-br shadow-[inset_0_2px_6px_rgba(255,255,255,.6)]', v.gradient)} />
                <span className="relative block font-display text-[17px] font-bold">{v.label}</span>
                <span className="relative mt-1 block pr-10 text-[12px] leading-snug text-soft">{v.tagline}</span>
                {on && <span className="absolute left-4 top-[84px] flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-white"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> Live</span>}
              </motion.button>
            );
          })}
        </div>
      </section>

      {recent.length > 0 && (
        <Rail title="Jump back in" subtitle="Your last plays">
          {recent.map((t, i) => <TrackCard key={t.key} track={t} list={recent} index={i} />)}
        </Rail>
      )}

      <Rail title="Trending worldwide" subtitle="What the world is playing this week"
        action={<Link href="/search?tab=charts" className="flex items-center gap-1 text-sm text-soft hover:text-white">Charts <ArrowRight className="h-4 w-4" /></Link>}>
        {world.length ? world.slice(0, 20).map((t, i) => <TrackCard key={t.key} track={t} list={world} index={i} />) : <RailSkeleton />}
      </Rail>

      <Rail title="Auralis Originals" subtitle="Made here. Tip the artist straight from the song."
        action={<Link href="/studio" className="flex items-center gap-1 text-sm text-aura-gold hover:text-white"><Mic2 className="h-4 w-4" /> Upload yours</Link>}>
        {originals === null ? <RailSkeleton n={4} /> : originals.length ? (
          originals.map((t, i) => <TrackCard key={t.key} track={t} list={originals} index={i} />)
        ) : (
          <div className="glass flex w-full max-w-2xl items-center gap-5 rounded-[24px] p-5">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-rose-500"><Sparkles className="h-7 w-7" /></span>
            <div className="flex-1">
              <p className="font-display text-lg font-bold">Be the first Auralis artist</p>
              <p className="mt-0.5 text-sm text-soft">Upload your songs, get discovered next to the world&apos;s music, and get tipped with Prime Pay.</p>
            </div>
            <Link href="/studio" className="btn-light shrink-0">Open Studio</Link>
          </div>
        )}
      </Rail>

      <Rail title="Hot in Africa" subtitle="Afrobeats and amapiano, rising now">
        {africa.length ? africa.map((t, i) => <TrackCard key={t.key} track={t} list={africa} index={i} />) : <RailSkeleton />}
      </Rail>

      {world.length > 0 && (
        <section className="mt-10">
          <h2 className="h-display mb-3.5 px-1 text-[21px] sm:text-2xl">Top 10 this week</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {world.slice(0, 10).map((t, i) => {
              const on = p.current?.key === t.key;
              return (
                <button key={t.key} onClick={() => (on ? p.toggle() : p.playTracks(world, i))}
                  className={clsx('glass group flex min-w-0 items-center gap-4 rounded-[22px] p-2.5 pr-4 text-left transition hover:bg-white/[0.08]', on && 'ring-1 ring-aura-cyan/50')}>
                  <span className={clsx('w-9 text-center font-display text-[30px] font-bold leading-none', i < 3 ? 'text-aura' : 'text-white/30')}>{i + 1}</span>
                  <Artwork src={t.artwork} seed={t.key} className="h-14 w-14" rounded="rounded-2xl" />
                  <span className="min-w-0 flex-1">
                    <span className={clsx('block truncate font-semibold', on && 'text-aura-cyan')}>{t.title}</span>
                    <span className="block truncate text-sm text-soft">{t.artist}</span>
                  </span>
                  <span className="text-xs tabular-nums text-muted">{fmtCount(t.plays)}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {playlists.length > 0 && (
        <Rail title="Playlists everyone's playing">
          {playlists.map((pl) => (
            <Link key={pl.id} href={`/playlist/${pl.id}`} className="group w-[164px] shrink-0 snap-start sm:w-[188px]">
              <div className="glass rounded-[22px] p-2">
                <div className="relative">
                  <Artwork src={pl.artwork} seed={pl.id} className="w-full" rounded="rounded-[16px]" />
                  <span className="absolute inset-x-2 bottom-2 rounded-xl bg-black/40 px-2 py-1 text-[11px] font-medium backdrop-blur-md">{pl.trackCount} songs</span>
                </div>
                <p className="truncate px-1 pt-2.5 text-[14px] font-semibold">{pl.title}</p>
                <p className="truncate px-1 pb-1 text-[12.5px] text-soft">by {pl.owner}</p>
              </div>
            </Link>
          ))}
        </Rail>
      )}

      <section className="mt-12 grid gap-4 md:grid-cols-3">
        {[
          { icon: Users, title: 'Listen Together', text: 'Start a room, share the code, and everyone hears the same beat at the same second.', href: `/together`, c: 'from-cyan-400 to-indigo-500' },
          { icon: Gift, title: 'Tip with Prime Pay', text: 'Love a song? Send the artist money in two taps, by M-Pesa or card.', href: '/studio', c: 'from-amber-300 to-rose-500' },
          { icon: Sparkles, title: 'Your Aura', text: 'Every minute you listen grows your aura. See your sound and your level.', href: '/aura', c: 'from-fuchsia-400 to-violet-600' },
        ].map(({ icon: Icon, title, text, href, c }) => (
          <Link key={title} href={href} className="glass group rounded-[26px] p-5 transition hover:-translate-y-1">
            <span className={clsx('flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br shadow-[0_8px_30px_-6px_rgba(168,85,247,.6)]', c)}><Icon className="h-5 w-5" /></span>
            <p className="mt-4 font-display text-lg font-bold">{title}</p>
            <p className="mt-1 text-sm leading-relaxed text-soft">{text}</p>
          </Link>
        ))}
      </section>

      <p className="mt-12 pb-4 text-center text-xs text-muted">
        World catalogue by Audius, the open music network. Auralis Originals uploaded by their artists. An Aurora Empire app.
      </p>
    </div>
  );
}

function dedupe(list: Track[]) {
  const seen = new Set<string>();
  return list.filter((t) => (seen.has(t.key) ? false : (seen.add(t.key), true)));
}
