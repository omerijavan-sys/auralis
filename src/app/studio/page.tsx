'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { BadgeCheck, CheckCircle2, Gift, ImagePlus, Loader2, Mic2, Music, ShieldCheck, Trash2, UploadCloud, Wallet } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { usePlayer } from '@/components/player/PlayerProvider';
import { Artwork } from '@/components/Artwork';
import { VerificationPanel } from '@/components/studio/VerificationPanel';
import { supabaseBrowser } from '@/lib/supabase/client';
import { DEMO, hasSupabase } from '@/lib/env';
import { listOriginals } from '@/lib/originals';
import { audioDuration, squareCover, uploadFile } from '@/lib/upload';
import { GENRES } from '@/lib/vibes';
import { fmtCount, fmtTime } from '@/lib/format';
import { openPrimePay, walletUrl } from '@/lib/primepay';
import type { Track } from '@/lib/types';

const MOODS = ['Upbeat', 'Energizing', 'Romantic', 'Peaceful', 'Melancholy', 'Fiery', 'Cool', 'Sensual', 'Empowering', 'Easygoing'];

export default function StudioPage() {
  const { me, loading, refresh } = useAuth();
  const [ready, setReady] = useState<boolean | null>(null);
  const [tab, setTab] = useState<'music' | 'verify'>('music');
  const [banned, setBanned] = useState(false);

  useEffect(() => {
    if (DEMO) return setReady(true);
    if (!hasSupabase()) return setReady(false);
    supabaseBrowser().from('auralis_artists').select('user_id', { head: true, count: 'exact' }).then(({ error }) => setReady(!error));
  }, []);

  useEffect(() => {
    if (DEMO || !me || !hasSupabase()) return setBanned(false);
    supabaseBrowser().rpc('am_i_banned').then(({ data, error }) => setBanned(!error && data === true));
  }, [me]);

  if (loading || ready === null) return <div className="pt-6"><div className="skeleton h-64 rounded-[32px]" /></div>;

  return (
    <div className="pt-2 lg:pt-0">
      <section className="glass relative overflow-hidden rounded-[32px] p-6 sm:p-9">
        <div aria-hidden className="absolute -right-16 -top-24 h-80 w-80 rounded-full bg-gradient-to-br from-amber-300 via-rose-500 to-fuchsia-600 opacity-50 blur-[80px]" />
        <p className="eyebrow relative flex items-center gap-2"><Mic2 className="h-4 w-4" /> Artist Studio</p>
        <h1 className="h-display relative mt-2 text-4xl sm:text-5xl">Your music. Your fans. <span className="text-aura">Your money.</span></h1>
        <p className="relative mt-3 max-w-xl text-soft">Upload your songs, show up next to the world&apos;s music, and get tipped straight to your Prime Pay wallet.</p>
      </section>

      {!ready ? (
        <Card><p className="h-display text-xl">The Studio opens soon</p><p className="mt-1 text-sm text-soft">Artist uploads switch on when Auralis launches.</p></Card>
      ) : !me ? (
        <Card>
          <p className="h-display text-xl">Sign in with your Primegram account</p>
          <p className="mt-1 text-sm text-soft">Your artist page and tips use the same account as Primegram X and XORA.</p>
          <Link href="/login?next=/studio" className="btn-aura mt-5">Sign in</Link>
        </Card>
      ) : !me.artist ? (
        <ArtistSetup onDone={refresh} defaultName={me.name} username={me.username} />
      ) : banned ? (
        <Card>
          <p className="h-display text-xl">Your account is suspended</p>
          <p className="mt-1 text-sm text-soft">A Primegram admin has limited this account, so uploads and releases on Auralis are paused. Reply to your ban notice if you think this is a mistake.</p>
        </Card>
      ) : (
        <>
          <StudioTabs tab={tab} onChange={setTab} verified={Boolean(me.artist.verified)} />
          {tab === 'music' ? (
            <Dashboard
              artistName={me.artist.stage_name}
              username={me.artist.username}
              userId={me.id}
              verified={Boolean(me.artist.verified)}
              onVerify={() => setTab('verify')}
            />
          ) : (
            <VerificationPanel />
          )}
        </>
      )}
    </div>
  );
}

function StudioTabs({ tab, onChange, verified }: { tab: 'music' | 'verify'; onChange: (t: 'music' | 'verify') => void; verified: boolean }) {
  const items = [
    { id: 'music' as const, label: 'My music', icon: Music },
    { id: 'verify' as const, label: 'Verification', icon: verified ? BadgeCheck : ShieldCheck },
  ];
  return (
    <div role="tablist" aria-label="Artist Studio sections" className="mt-6 inline-flex max-w-full gap-1 rounded-full bg-white/[0.05] p-1 ring-1 ring-white/10">
      {items.map(({ id, label, icon: Icon }) => {
        const on = tab === id;
        return (
          <button
            key={id}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(id)}
            className={clsx(
              'flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition sm:px-5',
              on ? 'bg-white text-black shadow-[0_6px_20px_-6px_rgba(255,255,255,.45)]' : 'text-soft hover:text-white',
            )}
          >
            <Icon className={clsx('h-4 w-4', id === 'verify' && (verified ? 'text-aura-cyan' : 'text-aura-gold'))} />
            {label}
            {id === 'verify' && verified && <span className="sr-only">— verified</span>}
            {id === 'verify' && !verified && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-aura-gold" />}
          </button>
        );
      })}
    </div>
  );
}

function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={clsx('glass mt-6 rounded-[28px] p-6 sm:p-8', className)}>{children}</div>;
}

function ArtistSetup({ onDone, defaultName, username }: { onDone: () => void; defaultName: string; username: string | null }) {
  const [name, setName] = useState(defaultName);
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const { error } = await supabaseBrowser().rpc('auralis_become_artist', { _stage_name: name.trim(), _bio: bio.trim() || null, _location: location.trim() || null });
    setBusy(false);
    if (error) return setErr(error.message);
    onDone();
  }
  return (
    <Card>
      <p className="h-display text-2xl">Make your artist page</p>
      {!username && <p className="mt-2 rounded-xl bg-amber-400/10 px-3 py-2 text-sm text-amber-200">Set a username on Primegram first, so fans can find you and tip you.</p>}
      <form onSubmit={save} className="mt-5 grid max-w-xl grid-cols-1 gap-3">
        <input className="input" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Artist name" />
        <input className="input" maxLength={80} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City, country (optional)" />
        <textarea className="input min-h-[110px]" maxLength={1000} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell fans who you are (optional)" />
        {err && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{err}</p>}
        <button disabled={busy || !name.trim() || !username} className="btn-aura w-fit px-6 py-3">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mic2 className="h-4 w-4" />} Create artist page</button>
      </form>
    </Card>
  );
}

function Dashboard({ artistName, username, userId, verified, onVerify }: { artistName: string; username: string | null; userId: string; verified: boolean; onVerify: () => void }) {
  const p = usePlayer();
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const load = useCallback(() => listOriginals({ artistId: DEMO ? undefined : userId, order: 'new', limit: 100 }).then(setTracks), [userId]);
  useEffect(() => { load(); }, [load]);
  const plays = (tracks ?? []).reduce((n, t) => n + (t.plays ?? 0), 0);
  const likes = (tracks ?? []).reduce((n, t) => n + (t.likes ?? 0), 0);

  async function remove(t: Track) {
    if (!confirm(`Take down "${t.title}"?`)) return;
    await supabaseBrowser().from('auralis_tracks').update({ status: 'removed' }).eq('id', t.id);
    load();
  }

  return (
    <>
      {!verified && (
        <div className="glass mt-6 flex flex-col gap-3 rounded-[24px] p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2.5 text-sm leading-relaxed text-soft">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-aura-gold" />
            <span><span className="font-medium text-white">You&apos;re not verified yet.</span> Uploading works as usual — verification adds the blue tick to your artist page and Primegram profile.</span>
          </p>
          <button onClick={onVerify} className="btn-aura shrink-0 px-5 py-2.5">Get verified</button>
        </div>
      )}
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[{ l: 'Songs', v: tracks?.length ?? 0 }, { l: 'Plays', v: fmtCount(plays) }, { l: 'Likes', v: fmtCount(likes) }].map((x) => (
          <div key={x.l} className="glass rounded-[24px] p-5"><p className="h-display text-3xl">{x.v}</p><p className="text-xs text-soft">{x.l}</p></div>
        ))}
        <a href={walletUrl()} onClick={openPrimePay} className="glass group rounded-[24px] p-5 transition hover:bg-white/[0.08]">
          <Wallet className="h-6 w-6 text-emerald-400" />
          <p className="mt-2 font-semibold">Tips wallet</p>
          <p className="text-xs text-soft">Open Prime Pay</p>
        </a>
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[420px_1fr]">
        <Uploader onDone={load} />
        <section>
          <div className="flex items-center justify-between px-1">
            <h2 className="h-display text-2xl">{artistName}&apos;s songs</h2>
            {username && <Link href={`/a/${username}`} className="text-sm text-soft hover:text-white">View artist page</Link>}
          </div>
          <div className="glass mt-3 rounded-[26px] p-2">
            {tracks === null ? <p className="p-6 text-center text-soft">Loading…</p> : tracks.length === 0 ? (
              <p className="p-8 text-center text-soft">No songs yet. Upload your first one.</p>
            ) : tracks.map((t, i) => (
              <div key={t.key} className="flex items-center gap-3 rounded-2xl px-2.5 py-2 hover:bg-white/[0.05]">
                <button onClick={() => p.playTracks(tracks, i)}><Artwork src={t.artwork} seed={t.key} className="h-12 w-12" rounded="rounded-xl" /></button>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{t.title}</p>
                  <p className="text-xs text-soft">{fmtCount(t.plays)} plays · {fmtCount(t.likes)} likes · {fmtTime(t.duration)}</p>
                </div>
                <button className="icon-btn h-9 w-9 hover:text-red-300" onClick={() => remove(t)} aria-label="Take down"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
          <p className="mt-3 flex items-center gap-2 px-1 text-xs text-muted"><Gift className="h-3.5 w-3.5 text-aura-gold" /> Every song shows a Tip button. Tips land in your Prime Pay wallet.</p>
        </section>
      </div>
    </>
  );
}

function Uploader({ onDone }: { onDone: () => void }) {
  const [audio, setAudio] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('Afrobeats');
  const [mood, setMood] = useState('Upbeat');
  const [rights, setRights] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  useEffect(() => {
    if (!cover) return setCoverUrl(null);
    const u = URL.createObjectURL(cover);
    setCoverUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [cover]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!audio) return;
    setErr(null);
    setOk(false);
    try {
      setProgress(0);
      const duration = await audioDuration(audio);
      if (duration < 30) throw new Error('Songs need to be at least 30 seconds long');
      const coverPublic = cover ? await uploadFile(await squareCover(cover), 'cover') : null;
      const audioUrl = await uploadFile(audio, 'audio', setProgress);
      const { error } = await supabaseBrowser().rpc('auralis_publish_track', {
        _title: title.trim(), _genre: genre, _mood: mood, _audio_url: audioUrl, _cover_url: coverPublic, _duration_s: duration,
      });
      if (error) throw error;
      setOk(true);
      setAudio(null); setCover(null); setTitle(''); setRights(false);
      onDone();
    } catch (x) {
      setErr(x instanceof Error ? x.message : 'Upload failed');
    } finally {
      setProgress(null);
    }
  }

  return (
    <form onSubmit={submit} className="glass rounded-[28px] p-5">
      <h2 className="h-display text-2xl">Release a song</h2>
      <div className="mt-4 flex gap-3">
        <label className="relative flex h-28 w-28 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-[20px] border border-dashed border-white/20 bg-white/[0.04] hover:bg-white/[0.07]">
          {coverUrl ? <img src={coverUrl} alt="" className="h-full w-full object-cover" /> : <span className="flex flex-col items-center gap-1 text-xs text-soft"><ImagePlus className="h-6 w-6" /> Cover</span>}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => setCover(e.target.files?.[0] ?? null)} />
        </label>
        <label className={clsx('flex flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-[20px] border border-dashed p-3 text-center text-sm', audio ? 'border-aura-cyan/50 bg-aura-cyan/5' : 'border-white/20 bg-white/[0.04] hover:bg-white/[0.07]')}>
          {audio ? <Music className="h-6 w-6 text-aura-cyan" /> : <UploadCloud className="h-6 w-6 text-soft" />}
          <span className="line-clamp-2 break-all text-xs text-soft">{audio ? audio.name : 'MP3, M4A, WAV or FLAC, up to 80 MB'}</span>
          <input type="file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.flac" className="hidden" onChange={(e) => { const f = e.target.files?.[0] ?? null; setAudio(f); if (f && !title) setTitle(f.name.replace(/\.[^.]+$/, '').slice(0, 100)); }} />
        </label>
      </div>
      <input className="input mt-3" required maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Song title" />
      <div className="mt-3 grid grid-cols-2 gap-3">
        <select className="input" value={genre} onChange={(e) => setGenre(e.target.value)}>{GENRES.map((g) => <option key={g} className="bg-night">{g}</option>)}</select>
        <select className="input" value={mood} onChange={(e) => setMood(e.target.value)}>{MOODS.map((m) => <option key={m} className="bg-night">{m}</option>)}</select>
      </div>
      <label className="mt-4 flex items-start gap-3 text-sm text-soft">
        <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-0.5 h-4 w-4 accent-violet-500" />
        I made this song or have the rights to release it, and it has no samples I&apos;m not allowed to use.
      </label>
      {err && <p className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{err}</p>}
      {ok && <p className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300"><CheckCircle2 className="h-4 w-4" /> Released. It&apos;s live on Auralis.</p>}
      <button disabled={!audio || !title.trim() || !rights || progress !== null} className="btn-aura mt-4 w-full py-3">
        {progress !== null ? <><Loader2 className="h-4 w-4 animate-spin" /> Uploading {progress}%</> : <><UploadCloud className="h-4 w-4" /> Release</>}
      </button>
    </form>
  );
}
