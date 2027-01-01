'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import clsx from 'clsx';
import { AnimatePresence, motion } from 'framer-motion';
import { BadgeCheck, CheckCircle2, ChevronDown, Download, Gift, Heart, ListMusic, Loader2, MicVocal, Moon, Radio, Share2, SlidersHorizontal, UserRound, Users } from 'lucide-react';
import { usePlayer } from './PlayerProvider';
import { AuraOrb } from './AuraOrb';
import { Progress } from './Progress';
import { TransportRow } from './Controls';
import { FxPanel } from './FxPanel';
import { QueuePanel } from './QueuePanel';
import { Artwork } from '../Artwork';
import { TrackMenu } from '../TrackMenu';
import { isLiked, toggleLike, useLibrary } from '@/lib/library';
import { openPrimePay, tipUrl } from '@/lib/primepay';
import { artistHref } from '@/lib/links';
import { download, removeDownload, useDownloads } from '@/lib/downloads';
import { newRoomCode } from '@/lib/rooms';

/** Full-screen player: the cover inside a living aura, everything one tap away. */
export function NowPlaying() {
  const p = usePlayer();
  const open = p.view !== 'none' && !!p.current;
  return <AnimatePresence>{open && <NowPlayingSheet key="np" />}</AnimatePresence>;
}

function useOrbSize() {
  const [size, setSize] = useState(340);
  useEffect(() => {
    const f = () => setSize(Math.max(260, Math.min(520, Math.min(window.innerWidth - 24, window.innerHeight * 0.42))));
    f();
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  return size;
}

export function NowPlayingSheet({ preview = false }: { preview?: boolean }) {
  const p = usePlayer();
  const router = useRouter();
  const lib = useLibrary();
  const t = p.current!;
  const liked = isLiked(lib, t.key);
  const orb = useOrbSize();
  const dl = useDownloads();
  const saved = dl.items.some((d) => d.key === t.key);
  const saving = dl.busy[t.key];
  const [sleepOpen, setSleepOpen] = useState(false);
  const side = p.view === 'queue' || p.view === 'fx' ? p.view : null;

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && p.setView('none');
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [p]);

  async function share() {
    const url = `${window.location.origin}${window.location.pathname.split('/').slice(0, 2).join('/')}${artistHref(t)}`;
    try {
      if (navigator.share) await navigator.share({ title: `${t.title} by ${t.artist}`, url });
      else { await navigator.clipboard.writeText(url); p.notify('Link copied'); }
    } catch { /* cancelled */ }
  }

  const toggleDownload = () => {
    if (saved) removeDownload(t.key).then(() => p.notify('Download removed'));
    else download(t).then(() => p.notify('Downloaded. It plays without internet.'), (e: Error) => p.notify(e.message));
  };

  const tool = 'flex flex-col items-center gap-1.5 text-[11px] font-medium text-soft transition hover:text-white';
  const toolIcon = 'glass flex h-12 w-12 items-center justify-center rounded-2xl';

  return (
    <motion.div
      initial={preview ? false : { y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', damping: 30, stiffness: 260 }}
      className="fixed inset-0 z-[60] flex flex-col overflow-hidden bg-ink"
    >
      {/* Light from the cover itself. */}
      <div aria-hidden className="absolute inset-0">
        <img src={t.artworkLarge ?? t.artwork ?? ''} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-40 blur-[90px] saturate-150" />
        <div className="absolute inset-0" style={{ background: 'radial-gradient(80% 60% at 50% 35%, rgba(var(--c1),.35), transparent 70%), radial-gradient(60% 50% at 80% 90%, rgba(var(--c2),.3), transparent 70%)' }} />
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/30 to-black/80" />
      </div>

      <header className="relative z-10 flex items-center justify-between px-4 pb-2 pt-[max(14px,env(safe-area-inset-top))]">
        <button className="icon-btn text-white" onClick={() => p.setView('none')} aria-label="Close"><ChevronDown className="h-7 w-7" /></button>
        <div className="text-center">
          <p className="eyebrow">{p.vibe ? 'Vibe Radio' : 'Now playing'}</p>
          <p className="mt-0.5 flex items-center justify-center gap-1.5 text-sm font-semibold">
            {p.vibe && <Radio className="h-3.5 w-3.5 text-aura-cyan" />}
            {p.vibe?.label ?? (t.source === 'auralis' ? 'Auralis Originals' : 'From Audius')}
          </p>
        </div>
        <div className="flex items-center">
          <button className={clsx('icon-btn', p.view === 'queue' && 'bg-white/10 text-white')} onClick={() => p.setView(p.view === 'queue' ? 'now' : 'queue')} aria-label="Up next">
            <ListMusic className="h-6 w-6" />
          </button>
          <TrackMenu track={t} />
        </div>
      </header>

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col items-center gap-6 overflow-y-auto px-5 pb-[max(20px,env(safe-area-inset-bottom))] lg:flex-row lg:items-center lg:gap-14">
        <div className="flex flex-1 flex-col items-center justify-center">
          <div className="relative flex items-center justify-center" style={{ width: orb, height: orb }}>
            <AuraOrb size={orb} inner={0.6} className="absolute inset-0" />
            <motion.div
              animate={{ scale: p.playing ? 1 : 0.93 }}
              transition={{ type: 'spring', stiffness: 200, damping: 20 }}
              className="relative overflow-hidden rounded-full shadow-[0_30px_80px_-10px_rgba(0,0,0,.8)]"
              style={{ width: orb * 0.6 - 10, height: orb * 0.6 - 10 }}
            >
              <Artwork src={t.artworkLarge ?? t.artwork} seed={t.key} className={clsx('h-full w-full animate-spinSlow', !p.playing && '[animation-play-state:paused]')} rounded="rounded-full" />
              <div className="absolute inset-0 rounded-full shadow-[inset_0_0_0_1px_rgba(255,255,255,.18),inset_0_10px_40px_rgba(255,255,255,.15)]" />
              <div className="absolute left-1/2 top-1/2 h-[14%] w-[14%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-ink/80 backdrop-blur" />
            </motion.div>
          </div>
        </div>

        <div className="w-full max-w-md lg:max-w-[440px]">
          {side ? (
            <div className="glass max-h-[62vh] overflow-hidden rounded-[28px]">
              {side === 'queue' ? <QueuePanel /> : <FxPanel />}
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h1 className="h-display truncate text-[26px] leading-tight sm:text-3xl">{t.title}</h1>
                  <Link href={artistHref(t)} onClick={() => p.setView('none')} className="mt-1 flex items-center gap-1.5 text-[16px] text-soft hover:text-white">
                    <span className="truncate">{t.artist}</span>
                    {t.verified && <BadgeCheck className="h-4 w-4 text-aura-cyan" />}
                  </Link>
                </div>
                <button onClick={() => toggleLike(t)} className="icon-btn mt-1 h-11 w-11" aria-label={liked ? 'Unlike' : 'Like'}>
                  <Heart className={clsx('h-6 w-6 transition', liked ? 'scale-110 fill-aura-pink text-aura-pink drop-shadow-[0_0_12px_rgba(244,114,182,.8)]' : 'text-white')} />
                </button>
              </div>
              <div className="mt-5"><Progress /></div>
              <div className="mt-3"><TransportRow size={70} /></div>

              <div className="mt-7 grid grid-cols-4 gap-x-2 gap-y-4">
                <button className={tool} onClick={toggleDownload} disabled={saving !== undefined}>
                  <span className={clsx(toolIcon, saved ? 'text-aura-cyan' : 'text-white')}>
                    {saving !== undefined ? <Loader2 className="h-5 w-5 animate-spin" /> : saved ? <CheckCircle2 className="h-5 w-5" /> : <Download className="h-5 w-5" />}
                  </span>
                  {saving !== undefined ? (saving > 0 ? `${Math.round(saving * 100)}%` : 'Saving') : saved ? 'Saved' : 'Download'}
                </button>
                <button className={tool} onClick={() => p.setPanel('lyrics')}>
                  <span className={clsx(toolIcon, 'text-white')}><MicVocal className="h-5 w-5" /></span>Lyrics
                </button>
                <button className={tool} onClick={() => p.setPanel('artist')}>
                  <span className={clsx(toolIcon, 'text-white')}><UserRound className="h-5 w-5" /></span>Artist
                </button>
                <button className={tool} onClick={() => p.setView('fx')}>
                  <span className={clsx(toolIcon, p.fx.preset !== 'flat' || p.fx.orbit ? 'text-aura-cyan' : 'text-white')}><SlidersHorizontal className="h-5 w-5" /></span>Aura FX
                </button>
                <button className={tool} onClick={() => { p.setView('none'); router.push(`/room/${newRoomCode()}?host=1`); }}>
                  <span className={clsx(toolIcon, 'text-white')}><Users className="h-5 w-5" /></span>Together
                </button>
                <div className="relative">
                  <button className={clsx(tool, 'w-full')} onClick={() => setSleepOpen((o) => !o)}>
                    <span className={clsx(toolIcon, p.sleepAt ? 'text-aura-gold' : 'text-white')}><Moon className="h-5 w-5" /></span>
                    {p.sleepAt ? `${Math.max(1, Math.round((p.sleepAt - Date.now()) / 60000))}m` : 'Sleep'}
                  </button>
                  {sleepOpen && (
                    <div className="glass-strong absolute bottom-[110%] left-1/2 z-20 w-40 -translate-x-1/2 rounded-2xl p-1.5">
                      {[15, 30, 45, 60].map((m) => (
                        <button key={m} className="w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-white/10" onClick={() => { p.setSleep(m); setSleepOpen(false); }}>{m} minutes</button>
                      ))}
                      {p.sleepAt && <button className="w-full rounded-xl px-3 py-2 text-left text-sm text-red-300 hover:bg-white/10" onClick={() => { p.setSleep(null); setSleepOpen(false); }}>Turn off</button>}
                    </div>
                  )}
                </div>
                {t.tipUsername ? (
                  <a className={tool} href={tipUrl(t.tipUsername, t.id)} onClick={openPrimePay}>
                    <span className={clsx(toolIcon, 'text-aura-gold')}><Gift className="h-5 w-5" /></span>Tip
                  </a>
                ) : (
                  <button className={tool} onClick={() => p.setView('queue')}>
                    <span className={clsx(toolIcon, 'text-white')}><ListMusic className="h-5 w-5" /></span>Up next
                  </button>
                )}
                <button className={tool} onClick={share}>
                  <span className={clsx(toolIcon, 'text-white')}><Share2 className="h-5 w-5" /></span>Share
                </button>
              </div>
              {!p.fxReady && p.playing && (
                <p className="mt-5 text-center text-[11.5px] text-muted">This song&apos;s server doesn&apos;t share its sound wave, so the aura is dancing on its own.</p>
              )}
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
