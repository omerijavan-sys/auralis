'use client';
import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import { Home, Library, LogIn, Mic2, Music2, Search, ShieldCheck, Sparkles, Users, Wallet } from 'lucide-react';
import { Wordmark, Logo } from './Logo';
import { MiniPlayer, Toast } from './player/MiniPlayer';
import { AppleBar } from './player/AppleBar';
import { NowPlaying } from './player/NowPlaying';
import { usePlayer } from './player/PlayerProvider';
import { useAuth } from './AuthProvider';
import { useLibrary } from '@/lib/library';
import { openPrimePay, walletUrl } from '@/lib/primepay';

const NAV = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/search', label: 'Search', icon: Search },
  { href: '/together', label: 'Together', icon: Users },
  { href: '/library', label: 'Library', icon: Library },
  { href: '/aura', label: 'Your Aura', icon: Sparkles },
];

export function Avatar({ src, name, size = 34 }: { src: string | null | undefined; name: string; size?: number }) {
  return src ? (
    <img src={src} alt="" className="rounded-full object-cover ring-2 ring-white/15" style={{ width: size, height: size }} />
  ) : (
    <span className="flex items-center justify-center rounded-full bg-gradient-to-br from-aura-violet to-aura-cyan font-bold text-white ring-2 ring-white/15"
      style={{ width: size, height: size, fontSize: size * 0.42 }}>{name.slice(0, 1).toUpperCase()}</span>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const p = usePlayer();
  const { me } = useAuth();
  const lib = useLibrary();
  const active = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));

  // Keyboard: space play/pause, arrows seek, shift+arrows skip.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable) return;
      if (e.code === 'Space' && p.current) { e.preventDefault(); p.toggle(); }
      else if (e.key === 'ArrowRight' && e.shiftKey) p.next();
      else if (e.key === 'ArrowLeft' && e.shiftKey) p.prev();
      else if (e.key === 'ArrowRight') p.seek(p.getTime() + 10);
      else if (e.key === 'ArrowLeft') p.seek(p.getTime() - 10);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [p]);

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-4 left-4 z-30 hidden w-[240px] flex-col lg:flex">
        <div className="glass flex h-full flex-col rounded-[28px] p-4">
          <Link href="/" className="px-2 pb-6 pt-2"><Wordmark /></Link>
          <nav className="space-y-1">
            {NAV.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href}
                className={clsx('relative flex items-center gap-3.5 rounded-2xl px-3.5 py-2.5 text-[15px] font-medium transition',
                  active(href) ? 'bg-white/[0.09] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.1)]' : 'text-soft hover:bg-white/[0.05] hover:text-white')}>
                {active(href) && <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-gradient-to-b from-aura-violet to-aura-cyan shadow-[0_0_12px_rgba(168,85,247,.9)]" />}
                <Icon className="h-5 w-5" /> {label}
              </Link>
            ))}
            <Link href="/studio" className={clsx('flex items-center gap-3.5 rounded-2xl px-3.5 py-2.5 text-[15px] font-medium transition', active('/studio') ? 'bg-white/[0.09] text-white' : 'text-soft hover:bg-white/[0.05] hover:text-white')}>
              <Mic2 className="h-5 w-5" /> Artist Studio
            </Link>
            <Link href="/apple-music" className={clsx('flex items-center gap-3.5 rounded-2xl px-3.5 py-2.5 text-[15px] font-medium transition', active('/apple-music') ? 'bg-white/[0.09] text-white' : 'text-soft hover:bg-white/[0.05] hover:text-white')}>
              <Music2 className="h-5 w-5 text-rose-400" /> Apple Music
            </Link>
            {me?.admin && (
              <Link href="/admin" className={clsx('flex items-center gap-3.5 rounded-2xl px-3.5 py-2.5 text-[15px] font-medium transition', active('/admin') ? 'bg-white/[0.09] text-white' : 'text-soft hover:bg-white/[0.05] hover:text-white')}>
                <ShieldCheck className="h-5 w-5 text-aura-gold" /> Admin
              </Link>
            )}
            <a href={walletUrl()} onClick={openPrimePay} className="flex items-center gap-3.5 rounded-2xl px-3.5 py-2.5 text-[15px] font-medium text-soft transition hover:bg-white/[0.05] hover:text-white">
              <Wallet className="h-5 w-5 text-emerald-400" /> Prime Pay
            </a>
          </nav>
          <div className="mt-6 min-h-0 flex-1 overflow-y-auto border-t border-white/10 pt-4">
            <p className="eyebrow px-3 pb-2">Your playlists</p>
            <Link href="/library?tab=liked" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-soft hover:bg-white/[0.05] hover:text-white">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-aura-pink to-aura-violet text-xs">♥</span>
              Liked songs <span className="ml-auto text-xs text-muted">{lib.liked.length}</span>
            </Link>
            {lib.playlists.slice(0, 12).map((pl) => (
              <Link key={pl.id} href={`/library/${pl.id}`} className="block truncate rounded-xl px-3 py-2 text-sm text-soft hover:bg-white/[0.05] hover:text-white">{pl.title}</Link>
            ))}
          </div>
          <div className="mt-3 border-t border-white/10 pt-3">
            {me ? (
              <Link href="/aura" className="flex items-center gap-3 rounded-2xl px-2 py-1.5 hover:bg-white/[0.05]">
                <Avatar src={me.avatar} name={me.name} />
                <span className="min-w-0"><span className="block truncate text-sm font-semibold">{me.name}</span><span className="block truncate text-xs text-soft">{me.username ? `@${me.username}` : 'Primegram account'}</span></span>
              </Link>
            ) : (
              <Link href="/login" className="btn-aura w-full"><LogIn className="h-4 w-4" /> Sign in</Link>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between px-4 pb-2 pt-[max(12px,env(safe-area-inset-top))] lg:hidden">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-ink/90 via-ink/60 to-transparent" />
        <Link href="/" className="relative"><Wordmark /></Link>
        <div className="relative flex items-center gap-2">
          {me?.admin && <Link href="/admin" className="icon-btn" aria-label="Auralis admin"><ShieldCheck className="h-5 w-5 text-aura-gold" /></Link>}
          <Link href="/studio" className="icon-btn" aria-label="Artist Studio"><Mic2 className="h-5 w-5" /></Link>
          {me ? <Link href="/aura" aria-label="Your Aura"><Avatar src={me.avatar} name={me.name} size={32} /></Link> : <Link href="/login" className="glass-pill px-3.5 py-1.5 text-[13px]">Sign in</Link>}
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-4 pb-44 lg:pl-[276px] lg:pr-6 lg:pt-6">{children}</main>

      {/* Mobile tab bar */}
      <nav className="fixed inset-x-2 bottom-[max(8px,env(safe-area-inset-bottom))] z-40 lg:hidden">
        <div className="glass-strong flex items-center justify-around rounded-[26px] px-1 py-1.5">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={clsx('flex min-w-0 max-w-[80px] flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[10.5px] font-medium transition', active(href) ? 'text-white' : 'text-muted')}>
              {href === '/aura' ? (
                <span className={clsx('flex h-6 w-6 items-center justify-center rounded-full', active(href) && 'shadow-[0_0_16px_rgba(168,85,247,.9)]')}><Logo size={22} /></span>
              ) : (
                <Icon className={clsx('h-[22px] w-[22px]', active(href) && 'drop-shadow-[0_0_8px_rgba(var(--c1),.9)]')} />
              )}
              <span className="max-w-full truncate">{label === 'Your Aura' ? 'Aura' : label}</span>
            </Link>
          ))}
        </div>
      </nav>

      <AppleBar />
      <MiniPlayer />
      <NowPlaying />
      <Toast />
    </div>
  );
}
