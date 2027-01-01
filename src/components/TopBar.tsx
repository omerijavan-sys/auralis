'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { Disc3, Mic2, MicVocal, WifiOff } from 'lucide-react';
import { Wordmark } from './Logo';
import { Artwork } from './Artwork';
import { usePlayer } from './player/PlayerProvider';
import { useDj } from './dj/DjProvider';
import { useAuth } from './AuthProvider';
import { Avatar } from './Shell';

/** Stays put while you scroll: the DJ on the left, the playing artist on the right. */
export function TopBar() {
  const p = usePlayer();
  const dj = useDj();
  const { me } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [offline, setOffline] = useState(false);
  const t = p.current;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    const onNet = () => setOffline(!navigator.onLine);
    onScroll(); onNet();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('online', onNet);
    window.addEventListener('offline', onNet);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('online', onNet); window.removeEventListener('offline', onNet); };
  }, []);

  return (
    <header className={clsx('fixed inset-x-0 top-0 z-30 border-b pt-[env(safe-area-inset-top)] transition-colors lg:left-[260px]',
      scrolled ? 'border-white/10 bg-ink/85 backdrop-blur-2xl' : 'border-transparent bg-transparent')}>
      <div className="flex h-[60px] items-center gap-2 px-3 lg:px-6">
        <Link href="/" className="lg:hidden"><Wordmark /></Link>
        <Link href="/dj" className={clsx('glass-pill shrink-0 px-3 py-1.5 text-[13px]', dj.on && 'text-aura-cyan')}>
          <Disc3 className={clsx('h-4 w-4', dj.on && p.playing && 'animate-spin')} /> DJ
        </Link>
        {offline && (
          <Link href="/library?tab=downloads" className="flex items-center gap-1 text-xs font-semibold text-aura-gold"><WifiOff className="h-4 w-4" /><span className="hidden sm:inline">Offline: play downloads</span></Link>
        )}
        <div className="ml-auto flex min-w-0 items-center gap-1.5">
          {t ? (
            <>
              <button onClick={() => p.setPanel('lyrics')} className="icon-btn h-9 w-9 shrink-0" aria-label="Lyrics"><MicVocal className="h-5 w-5" /></button>
              <button onClick={() => p.setPanel('artist')} className="flex min-w-0 items-center gap-2 rounded-full bg-white/[0.08] py-1 pl-1 pr-1 sm:pr-3" aria-label={`About ${t.artist}`}>
                <Artwork key={t.artistAvatar ?? t.artistHandle} src={t.artistAvatar ?? t.artwork} seed={t.artistHandle} className="h-8 w-8 shrink-0" rounded="rounded-full" />
                <span className="hidden max-w-[160px] truncate text-[13px] font-semibold sm:block">{t.artist}</span>
              </button>
            </>
          ) : (
            <>
              <Link href="/studio" className="icon-btn lg:hidden" aria-label="Artist Studio"><Mic2 className="h-5 w-5" /></Link>
              {me ? <Link href="/aura" aria-label="Your Aura"><Avatar src={me.avatar} name={me.name} size={32} /></Link> : <Link href="/login" className="glass-pill px-3.5 py-1.5 text-[13px]">Sign in</Link>}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
