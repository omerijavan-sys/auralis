'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { Flame, Headphones, Music2, Share2, Sparkles } from 'lucide-react';
import { auraStats, nextLevel, useLibrary, type AuraStats } from '@/lib/library';
import { useAuth } from '@/components/AuthProvider';
import { usePlayer } from '@/components/player/PlayerProvider';
import { Artwork } from '@/components/Artwork';

const RANGES = [{ d: 7, l: '7 days' }, { d: 30, l: '30 days' }, { d: 365, l: 'This year' }];

export default function AuraPage() {
  const lib = useLibrary();
  const { me, signOut } = useAuth();
  const p = usePlayer();
  const [days, setDays] = useState(30);
  const st = useMemo(() => auraStats(lib, days), [lib, days]);
  const nx = nextLevel(st.auraScore);
  const prevAt = [0, 120, 600, 1800, 5000, 12000].filter((x) => x <= st.auraScore).pop() ?? 0;
  const pct = nx ? ((st.auraScore - prevAt) / (nx.at - prevAt)) * 100 : 100;

  return (
    <div className="pt-2 lg:pt-0">
      <section className="glass relative overflow-hidden rounded-[32px] p-6 sm:p-10">
        <div aria-hidden className="absolute -right-20 -top-28 h-96 w-96 rounded-full bg-gradient-to-br from-fuchsia-500 via-violet-600 to-cyan-400 opacity-50 blur-[90px]" />
        <div className="relative flex flex-col gap-8 md:flex-row md:items-center">
          <div className="relative mx-auto h-48 w-48 shrink-0 md:mx-0">
            <div className="absolute inset-0 animate-spinSlow rounded-full bg-[conic-gradient(from_0deg,#a855f7,#22d3ee,#f472b6,#fbbf24,#a855f7)] opacity-80 blur-md" />
            <div className="absolute inset-[6px] flex flex-col items-center justify-center rounded-full bg-ink/85 backdrop-blur-xl">
              <span className="eyebrow">Aura</span>
              <span className="h-display text-5xl text-aura">{st.auraScore.toLocaleString()}</span>
              <span className="mt-1 text-sm font-semibold text-white">{st.level}</span>
            </div>
          </div>
          <div className="flex-1">
            <p className="eyebrow">{me ? me.name : 'Your sound'}</p>
            <h1 className="h-display mt-2 text-4xl sm:text-5xl">Your Aura</h1>
            <p className="mt-2 max-w-lg text-soft">Every minute you listen, every song you love and every day in a row grows your aura.</p>
            {nx && (
              <div className="mt-5 max-w-md">
                <div className="flex justify-between text-xs text-soft"><span>{st.level}</span><span>{(nx.at - st.auraScore).toLocaleString()} to {nx.name}</span></div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-gradient-to-r from-aura-violet via-aura-pink to-aura-cyan shadow-[0_0_16px_rgba(168,85,247,.9)]" style={{ width: `${Math.max(3, pct)}%` }} />
                </div>
              </div>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              {RANGES.map((r) => (
                <button key={r.d} onClick={() => setDays(r.d)} className={clsx('glass-pill px-3.5 py-1.5 text-xs', days === r.d && 'bg-white text-black hover:bg-white')}>{r.l}</button>
              ))}
              <button onClick={() => shareAuraCard(st, me?.name ?? 'My')} className="btn-aura px-4 py-1.5 text-xs"><Share2 className="h-3.5 w-3.5" /> Share my aura</button>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-5 grid grid-cols-3 gap-3">
        {[
          { icon: Headphones, v: st.minutes.toLocaleString(), l: 'minutes' },
          { icon: Music2, v: st.tracks, l: 'songs' },
          { icon: Flame, v: st.streakDays, l: 'day streak' },
        ].map(({ icon: Icon, v, l }) => (
          <div key={l} className="glass rounded-[24px] p-4 sm:p-5">
            <Icon className="h-5 w-5 text-aura-cyan" />
            <p className="h-display mt-3 text-3xl">{v}</p>
            <p className="text-xs text-soft">{l}</p>
          </div>
        ))}
      </div>

      {st.minutes === 0 ? (
        <div className="glass mt-6 rounded-[28px] p-8 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-aura-violet" />
          <p className="h-display mt-3 text-xl">Your aura starts with one song</p>
          <p className="mt-1 text-sm text-soft">Play anything and come back. Your top artists and sounds appear here.</p>
          <Link href="/" className="btn-light mt-5">Find music</Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="glass rounded-[28px] p-5">
            <h2 className="h-display text-xl">Top artists</h2>
            <div className="mt-4 space-y-3">
              {st.topArtists.map((a, i) => (
                <div key={a.handle} className="flex items-center gap-3">
                  <span className="w-5 text-center font-display font-bold text-white/40">{i + 1}</span>
                  <Artwork src={a.avatar} seed={a.handle} className="h-11 w-11" rounded="rounded-full" />
                  <span className="min-w-0 flex-1 truncate font-medium">{a.name}</span>
                  <span className="text-xs text-soft">{Math.round(a.minutes)} min</span>
                </div>
              ))}
            </div>
          </section>
          <section className="glass rounded-[28px] p-5">
            <h2 className="h-display text-xl">Your sound</h2>
            <div className="mt-4 space-y-3.5">
              {st.topGenres.map((g, i) => {
                const max = st.topGenres[0]?.minutes || 1;
                return (
                  <div key={g.genre}>
                    <div className="flex justify-between text-sm"><span className="font-medium">{g.genre}</span><span className="text-soft">{Math.round(g.minutes)} min</span></div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full" style={{ width: `${(g.minutes / max) * 100}%`, background: ['linear-gradient(90deg,#a855f7,#22d3ee)', 'linear-gradient(90deg,#f472b6,#a855f7)', 'linear-gradient(90deg,#fbbf24,#f472b6)', 'linear-gradient(90deg,#22d3ee,#a3e635)', 'linear-gradient(90deg,#818cf8,#f0abfc)'][i] }} />
                    </div>
                  </div>
                );
              })}
              {!st.topGenres.length && <p className="text-sm text-soft">Listen a little more to see your sound.</p>}
            </div>
          </section>
          <section className="glass rounded-[28px] p-5 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="h-display text-xl">On repeat</h2>
              <button className="btn-light px-4 py-1.5 text-xs" onClick={() => p.playTracks(st.topTracks.map((t) => t.track), 0)}>Play</button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {st.topTracks.map(({ track, minutes }, i) => (
                <button key={track.key} onClick={() => p.playTracks(st.topTracks.map((t) => t.track), i)} className="flex items-center gap-3 rounded-2xl p-1.5 text-left hover:bg-white/[0.06] lg:flex-col lg:items-start">
                  <Artwork src={track.artwork} seed={track.key} className="h-14 w-14 lg:h-auto lg:w-full" rounded="rounded-2xl" />
                  <span className="min-w-0"><span className="block truncate text-sm font-semibold">{track.title}</span><span className="block truncate text-xs text-soft">{Math.round(minutes)} min</span></span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {me && (
        <div className="mt-10 flex justify-center">
          <button onClick={signOut} className="text-sm text-muted hover:text-white">Sign out of {me.username ? `@${me.username}` : 'your account'}</button>
        </div>
      )}
    </div>
  );
}

/** Draws a share card (story size) and opens the share sheet, or downloads it. */
async function shareAuraCard(st: AuraStats, name: string) {
  const W = 1080, H = 1920;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  x.fillStyle = '#04030a'; x.fillRect(0, 0, W, H);
  const blob = (cx: number, cy: number, r: number, col: string) => {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  };
  blob(200, 300, 800, 'rgba(168,85,247,.75)'); blob(950, 900, 700, 'rgba(34,211,238,.55)'); blob(400, 1700, 800, 'rgba(244,114,182,.5)');
  x.textAlign = 'center';
  x.fillStyle = 'rgba(255,255,255,.75)'; x.font = '600 40px system-ui, sans-serif';
  x.fillText(`${name.toUpperCase()}'S AURA`, W / 2, 330);
  const ring = x.createLinearGradient(240, 0, 840, 0);
  ring.addColorStop(0, '#f0abfc'); ring.addColorStop(0.5, '#a855f7'); ring.addColorStop(1, '#22d3ee');
  x.strokeStyle = ring; x.lineWidth = 26; x.shadowColor = '#a855f7'; x.shadowBlur = 60;
  x.beginPath(); x.arc(W / 2, 720, 290, 0, Math.PI * 2); x.stroke(); x.shadowBlur = 0;
  x.fillStyle = '#fff'; x.font = 'bold 190px system-ui, sans-serif'; x.fillText(st.auraScore.toLocaleString(), W / 2, 780);
  x.font = '600 56px system-ui, sans-serif'; x.fillText(st.level, W / 2, 870);
  x.font = '500 44px system-ui, sans-serif'; x.fillStyle = 'rgba(255,255,255,.85)';
  x.fillText(`${st.minutes.toLocaleString()} minutes · ${st.streakDays} day streak`, W / 2, 1140);
  x.textAlign = 'left'; x.font = '600 38px system-ui, sans-serif'; x.fillStyle = 'rgba(255,255,255,.6)';
  x.fillText('TOP ARTISTS', 140, 1280);
  x.fillStyle = '#fff'; x.font = '600 52px system-ui, sans-serif';
  st.topArtists.slice(0, 3).forEach((a, i) => x.fillText(`${i + 1}  ${a.name}`.slice(0, 30), 140, 1360 + i * 80));
  x.textAlign = 'center'; x.font = 'bold 48px system-ui, sans-serif';
  const wm = x.createLinearGradient(380, 0, 700, 0); wm.addColorStop(0, '#f0abfc'); wm.addColorStop(1, '#67e8f9');
  x.fillStyle = wm; x.fillText('A U R A L I S', W / 2, 1790);
  const file = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
  if (!file) return;
  const f = new File([file], 'my-aura.png', { type: 'image/png' });
  try {
    if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: 'My Auralis aura' }); return; }
  } catch { return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(f); a.download = 'my-aura.png'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
