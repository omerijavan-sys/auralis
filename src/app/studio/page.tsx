'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { BadgeCheck, CheckCircle2, Gift, ImagePlus, Loader2, Mic2, Music, Trash2, UploadCloud, Wallet } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { usePlayer } from '@/components/player/PlayerProvider';
import { Artwork } from '@/components/Artwork';
import { supabaseBrowser } from '@/lib/supabase/client';
import { DEMO, hasSupabase } from '@/lib/env';
import { Verification } from './Verification';
import { audioDuration, squareCover, uploadFile } from '@/lib/upload';
import { GENRES } from '@/lib/vibes';
import { fmtCount, fmtTime } from '@/lib/format';
import { openPrimePay, walletUrl } from '@/lib/primepay';
import { listOriginals, mapOriginal, type OriginalRow } from '@/lib/originals';
import type { Track } from '@/lib/types';

const MOODS = ['Upbeat', 'Energizing', 'Romantic', 'Peaceful', 'Melancholy', 'Fiery', 'Cool', 'Sensual', 'Empowering', 'Easygoing'];

export default function StudioPage() {
  const { me, loading, refresh } = useAuth();
  const [ready, setReady] = useState<boolean | null>(null);

  useEffect(() => {
    if (DEMO) return setReady(true);
    if (!hasSupabase()) return setReady(false);
    supabaseBrowser().from('auralis_artists').select('user_id', { head: true, count: 'exact' }).then(({ error }) => setReady(!error));
  }, []);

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
      ) : (
        <Studio artistName={me.artist.stage_name} username={me.artist.username} userId={me.id} verified={me.artist.verified} onChange={refresh} />
      )}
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

function EditProfile({ userId, verified, onChange }: { userId: string; verified: boolean; onChange: () => void }) {
  const p = usePlayer();
  const [form, setForm] = useState<{ name: string; bio: string; location: string } | null>(null);
  const [was, setWas] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (DEMO) { setForm({ name: 'Demo artist', bio: '', location: '' }); return; }
    supabaseBrowser().from('auralis_artists').select('stage_name, bio, location').eq('user_id', userId).maybeSingle().then(({ data }) => {
      setForm({ name: data?.stage_name ?? '', bio: data?.bio ?? '', location: data?.location ?? '' });
      setWas(data?.stage_name ?? '');
    });
  }, [userId]);

  if (!form) return <Card><p className="text-soft">Loading…</p></Card>;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const name = form!.name.trim();
    if (verified && name !== was && !confirm('Changing your name removes the blue tick until an admin checks the new name. Continue?')) return;
    setBusy(true);
    setErr(null);
    try {
      const avatar = photo ? await uploadFile(await squareCover(photo), 'cover') : null;
      const { error } = await supabaseBrowser().rpc('auralis_update_profile', { _stage_name: name, _bio: form!.bio, _location: form!.location, _avatar_url: avatar });
      if (error) throw error;
      setWas(name);
      setPhoto(null);
      p.notify('Profile saved');
      onChange();
    } catch (x) {
      setErr((x as { message?: string }).message ?? 'Could not save');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <p className="h-display text-2xl">Your artist profile</p>
      <form onSubmit={save} className="mt-5 grid max-w-xl grid-cols-1 gap-3">
        <label className="text-sm text-soft">Artist name<input className="input mt-1" required maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="text-sm text-soft">City, country<input className="input mt-1" maxLength={80} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></label>
        <label className="text-sm text-soft">About you<textarea className="input mt-1 min-h-[110px]" maxLength={1000} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></label>
        <label className="text-sm text-soft">New profile photo (optional)<input type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block text-sm" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} /></label>
        {err && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{err}</p>}
        <button disabled={busy || !form.name.trim()} className="btn-aura w-fit px-6 py-3">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Save</button>
      </form>
    </Card>
  );
}

type OwnTrack = Track & { status: string; note: string | null };

const STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Waiting for review', cls: 'bg-amber-400/15 text-amber-200' },
  live: { label: 'Live', cls: 'bg-emerald-500/15 text-emerald-300' },
  rejected: { label: 'Not approved', cls: 'bg-red-500/15 text-red-300' },
  hidden: { label: 'Hidden by admin', cls: 'bg-red-500/15 text-red-300' },
};

/** The artist's own songs in every state (the public lists only carry live ones). */
async function ownTracks(userId: string): Promise<OwnTrack[]> {
  if (DEMO) return (await listOriginals()).map((t) => ({ ...t, status: 'live', note: null }));
  const { data, error } = await supabaseBrowser()
    .from('auralis_tracks')
    .select('id, artist_id, title, genre, mood, audio_url, cover_url, duration_s, play_count, like_count, created_at, status, review_note')
    .eq('artist_id', userId).neq('status', 'removed').order('created_at', { ascending: false }).limit(100);
  if (error) return [];
  return data.map((r) => ({ ...mapOriginal(r as unknown as OriginalRow), status: r.status as string, note: r.review_note as string | null }));
}

function Studio(props: { artistName: string; username: string | null; userId: string; verified: boolean; onChange: () => void }) {
  const [tab, setTab] = useState<'songs' | 'profile' | 'verify'>('songs');
  const [suspended, setSuspended] = useState<string | null>(null);
  useEffect(() => {
    if (DEMO) return;
    supabaseBrowser().from('auralis_suspensions').select('reason').eq('user_id', props.userId).maybeSingle()
      .then(({ data }) => setSuspended(data?.reason ?? null));
  }, [props.userId]);

  if (suspended) {
    return <Card><p className="h-display text-xl text-red-300">Your artist account is suspended</p><p className="mt-1 text-sm text-soft">Reason: {suspended}</p></Card>;
  }
  return (
    <>
      <div className="glass mt-6 flex gap-1 rounded-full p-1">
        {([['songs', 'My songs'], ['profile', 'Edit profile'], ['verify', props.verified ? 'Verified' : 'Get verified']] as const).map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)}
            className={clsx('flex flex-1 items-center justify-center gap-2 rounded-full py-2.5 text-sm font-semibold transition', tab === id ? 'bg-white/[0.12] text-white' : 'text-soft hover:text-white')}>
            {id === 'verify' && <BadgeCheck className="h-4 w-4 text-aura-cyan" />}{label}
          </button>
        ))}
      </div>
      {tab === 'songs' ? <Dashboard {...props} /> : tab === 'profile' ? <EditProfile userId={props.userId} verified={props.verified} onChange={props.onChange} /> : <Verification userId={props.userId} verified={props.verified} onChange={props.onChange} />}
    </>
  );
}

function Dashboard({ artistName, username, userId, verified }: { artistName: string; username: string | null; userId: string; verified: boolean }) {
  const p = usePlayer();
  const [tracks, setTracks] = useState<OwnTrack[] | null>(null);
  const load = useCallback(() => ownTracks(userId).then(setTracks), [userId]);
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
        <Uploader onDone={load} verified={verified} />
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
                  <span className={clsx('mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold', STATUS[t.status]?.cls)}>{STATUS[t.status]?.label ?? t.status}</span>
                  {t.note && t.status !== 'live' && <p className="mt-0.5 text-xs text-red-300">{t.note}</p>}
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

function Uploader({ onDone, verified }: { onDone: () => void; verified: boolean }) {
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
      {ok && <p className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300"><CheckCircle2 className="h-4 w-4" /> {verified ? 'Released. It\u2019s live on Auralis.' : 'Sent. It goes live once an admin approves it.'}</p>}
      <button disabled={!audio || !title.trim() || !rights || progress !== null} className="btn-aura mt-4 w-full py-3">
        {progress !== null ? <><Loader2 className="h-4 w-4 animate-spin" /> Uploading {progress}%</> : <><UploadCloud className="h-4 w-4" /> {verified ? 'Release' : 'Send for review'}</>}
      </button>
    </form>
  );
}
