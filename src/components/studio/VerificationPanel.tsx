'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { BadgeCheck, Clock, ExternalLink, ImagePlus, Info, Link2, Loader2, Plus, Send, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { supabaseBrowser } from '@/lib/supabase/client';
import { DEMO, hasSupabase } from '@/lib/env';
import { uploadFile } from '@/lib/upload';
import { ACT_TYPES, actTypeLabel, isMissingSchema, normalizeLink, type ActType, type VerificationRequest } from '@/lib/admin-types';
import { fmtDate, timeAgo } from '@/lib/format';

const SELECT = 'id, artist_id, status, act_type, legal_name, links, proof_urls, note, admin_note, reviewed_by, reviewed_at, created_at';
const MAX_LINKS = 4;
const MAX_PROOFS = 3;

const STATUS_STYLE: Record<VerificationRequest['status'], string> = {
  pending: 'bg-aura-gold/10 text-aura-gold ring-aura-gold/25',
  approved: 'bg-aura-cyan/10 text-aura-cyan ring-aura-cyan/25',
  rejected: 'bg-red-500/10 text-red-300 ring-red-400/25',
};
const STATUS_LABEL: Record<VerificationRequest['status'], string> = {
  pending: 'Under review', approved: 'Approved', rejected: 'Declined',
};

export function VerificationStatusChip({ status }: { status: VerificationRequest['status'] }) {
  const Icon = status === 'approved' ? BadgeCheck : status === 'rejected' ? X : Clock;
  return (
    <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ring-1', STATUS_STYLE[status])}>
      <Icon className="h-3 w-3" /> {STATUS_LABEL[status]}
    </span>
  );
}

/** Studio tab: an artist sends their credentials to the Primegram admins for verification. */
export function VerificationPanel() {
  const { me } = useAuth();
  const [requests, setRequests] = useState<VerificationRequest[] | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [demoSent, setDemoSent] = useState(false);

  const load = useCallback(async () => {
    if (!me) return;
    if (DEMO || !hasSupabase()) { setRequests([]); return; }
    const { data, error } = await supabaseBrowser()
      .from('auralis_verification_requests')
      .select(SELECT)
      .eq('artist_id', me.id)
      .order('created_at', { ascending: false })
      .limit(10);
    if (error) {
      setNeedsSetup(isMissingSchema(error));
      setRequests([]);
      return;
    }
    setRequests((data ?? []) as unknown as VerificationRequest[]);
  }, [me]);

  useEffect(() => { load(); }, [load]);

  if (!me) return null;
  if (requests === null) return <div className="skeleton mt-6 h-56 rounded-[28px]" />;

  const verified = Boolean(me.artist?.verified);
  const pending = requests.find((r) => r.status === 'pending') ?? null;
  const reviewed = requests.filter((r) => r.status !== 'pending');
  const waiting = Boolean(pending) || demoSent;
  const lastDeclined = !verified && !waiting ? reviewed.find((r) => r.status === 'rejected') : null;

  return (
    <div className="mt-6 flex flex-col gap-6">
      {verified ? (
        <section className="glass relative overflow-hidden rounded-[28px] p-6 sm:p-8">
          <div aria-hidden className="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-aura-cyan/25 blur-[90px]" />
          <div className="relative flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-aura-cyan/10 text-aura-cyan ring-1 ring-aura-cyan/30">
              <BadgeCheck className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <p className="eyebrow">Verification</p>
              <h2 className="h-display mt-1 text-2xl sm:text-3xl">You&apos;re a verified artist</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-soft">
                Your blue tick shows next to your name on your Auralis artist page, on your songs and on your Primegram profile. Keep releasing — admins can review status at any time.
              </p>
            </div>
          </div>
        </section>
      ) : waiting ? (
        <section className="glass relative overflow-hidden rounded-[28px] p-6 sm:p-8">
          <div aria-hidden className="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-aura-gold/20 blur-[90px]" />
          <div className="relative flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-aura-gold/10 text-aura-gold ring-1 ring-aura-gold/30">
              <Clock className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <p className="eyebrow">Verification</p>
              <h2 className="h-display mt-1 text-2xl sm:text-3xl">Request under review</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-soft">
                {pending ? `Sent ${timeAgo(pending.created_at)}. ` : 'Sent. '}
                A Primegram admin checks every request by hand. You can keep uploading songs while you wait — once approved, your blue tick appears on your artist page and Primegram profile.
              </p>
            </div>
          </div>
        </section>
      ) : (
        <section className="glass relative overflow-hidden rounded-[28px] p-6 sm:p-8">
          <div aria-hidden className="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-aura-violet/30 blur-[90px]" />
          <div className="relative flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/[0.06] text-white ring-1 ring-white/15">
              <ShieldCheck className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <p className="eyebrow">Verification</p>
              <h2 className="h-display mt-1 text-2xl sm:text-3xl">Get verified for the blue tick</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-soft">
                Unverified artists can upload songs as usual. Verification tells fans you&apos;re really you — send a few links to your releases or socials and a Primegram admin reviews them by hand.
              </p>
            </div>
          </div>
        </section>
      )}

      {needsSetup && (
        <p className="rounded-2xl bg-amber-400/10 px-4 py-3 text-sm text-amber-200 ring-1 ring-amber-300/20">
          Verification opens right after the Auralis database update is applied.
        </p>
      )}

      {pending && <PendingDetails req={pending} />}

      {!verified && !waiting && !needsSetup && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
          <RequestForm
            declinedNote={lastDeclined?.admin_note ?? null}
            onSent={() => { if (DEMO) setDemoSent(true); load(); }}
          />
          <aside className="flex flex-col gap-4">
            <div className="glass rounded-[28px] p-6">
              <h3 className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4 text-aura-cyan" /> What admins look for</h3>
              <ul className="mt-4 flex list-disc flex-col gap-3 pl-4 text-sm leading-relaxed text-soft marker:text-muted">
                <li><span className="font-medium text-white">A public link to your music.</span> Spotify, Apple Music, YouTube, SoundCloud, Audiomack or Boomplay.</li>
                <li><span className="font-medium text-white">A profile that proves it&apos;s you.</span> Instagram, TikTok or X where you post about your releases.</li>
                <li><span className="font-medium text-white">Optional screenshots.</span> Distributor dashboard, Spotify for Artists or YouTube Studio — up to {MAX_PROOFS} images.</li>
                <li><span className="font-medium text-white">The same name.</span> Your stage name should match the profiles you link.</li>
              </ul>
            </div>
            <div className="glass rounded-[28px] p-5">
              <p className="flex items-center gap-2 text-sm font-medium text-aura-gold"><Info className="h-4 w-4" /> Keep screenshots public-safe</p>
              <p className="mt-2 text-xs leading-relaxed text-soft">
                They live on Auralis media storage like your covers. Never upload ID cards, passports or private documents — links are enough for most artists.
              </p>
            </div>
          </aside>
        </div>
      )}

      {reviewed.length > 0 && (
        <section className="glass rounded-[28px] p-6">
          <h3 className="h-display text-xl">Past requests</h3>
          <div className="mt-4 flex flex-col gap-3">
            {reviewed.map((r) => (
              <div key={r.id} className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/[0.06]">
                <div className="flex flex-wrap items-center gap-2">
                  <VerificationStatusChip status={r.status} />
                  <span className="text-sm text-soft">{actTypeLabel(r.act_type)} · sent {fmtDate(r.created_at)}</span>
                </div>
                {r.admin_note && (
                  <p className="mt-2 rounded-xl bg-white/[0.04] px-3 py-2 text-sm leading-relaxed text-soft">
                    &ldquo;{r.admin_note}&rdquo;
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function PendingDetails({ req }: { req: VerificationRequest }) {
  return (
    <section className="glass rounded-[28px] p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="eyebrow">Your request</p>
        <VerificationStatusChip status={req.status} />
      </div>
      <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted">Sending as</dt>
          <dd className="mt-0.5 text-sm font-medium">{actTypeLabel(req.act_type)}</dd>
        </div>
        {req.legal_name && (
          <div>
            <dt className="text-xs text-muted">Name</dt>
            <dd className="mt-0.5 text-sm font-medium">{req.legal_name}</dd>
          </div>
        )}
        <div>
          <dt className="text-xs text-muted">Sent</dt>
          <dd className="mt-0.5 text-sm font-medium">{fmtDate(req.created_at)} · {timeAgo(req.created_at)}</dd>
        </div>
      </dl>
      {req.note && <p className="mt-4 rounded-2xl bg-white/[0.04] p-4 text-sm leading-relaxed text-soft">{req.note}</p>}
      {req.links.length > 0 && (
        <ul className="mt-4 flex flex-col gap-2">
          {req.links.map((l) => (
            <li key={l}>
              <a href={l} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-aura-cyan hover:underline">
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{l.replace(/^https:\/\//, '')}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {req.proof_urls.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-3">
          {req.proof_urls.map((u) => (
            <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-2xl ring-1 ring-white/10">
              <img src={u} alt="Verification screenshot you sent" className="h-24 w-24 object-cover" />
            </a>
          ))}
        </div>
      )}
    </section>
  );
}

function RequestForm({ declinedNote, onSent }: { declinedNote: string | null; onSent: () => void }) {
  const [actType, setActType] = useState<ActType>('artist');
  const [legalName, setLegalName] = useState('');
  const [links, setLinks] = useState<string[]>(['']);
  const [proofs, setProofs] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function setLink(i: number, v: string) {
    setLinks((ls) => ls.map((l, idx) => (idx === i ? v : l)));
  }

  async function addProofs(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length) return;
    setErr(null);
    const slots = MAX_PROOFS - proofs.length;
    if (slots <= 0) return setErr(`You can attach up to ${MAX_PROOFS} screenshots`);
    if (files.length > slots) setErr(`Only ${MAX_PROOFS} screenshots fit — adding the first ${slots}.`);
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const f of files.slice(0, slots)) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) throw new Error(`${f.name} needs to be a JPG, PNG or WebP`);
        if (f.size > 10 * 1024 * 1024) throw new Error(`${f.name} is over 10 MB`);
        urls.push(await uploadFile(f, 'proof'));
      }
      setProofs((p) => [...p, ...urls].slice(0, MAX_PROOFS));
    } catch (x) {
      setErr(x instanceof Error ? x.message : 'Could not upload that screenshot');
    } finally {
      setUploading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    const clean = links.map(normalizeLink).filter(Boolean);
    if (clean.length === 0 && proofs.length === 0) return setErr('Add at least one link or screenshot so an admin can verify you');
    if (clean.some((l) => !/^https:\/\/[^\s]+$/.test(l))) return setErr('Links need to be full web addresses, like https://open.spotify.com/artist/…');
    if (DEMO) {
      setLinks(['']); setProofs([]); setNote(''); setLegalName(''); setRights(false);
      onSent();
      return;
    }
    setBusy(true);
    const { error } = await supabaseBrowser().rpc('auralis_request_verification', {
      _act_type: actType,
      _legal_name: legalName.trim() || null,
      _links: clean,
      _proof_urls: proofs,
      _note: note.trim() || null,
    });
    setBusy(false);
    if (error) {
      return setErr(isMissingSchema(error) ? 'Verification opens right after the Auralis database update is applied.' : error.message);
    }
    setLinks(['']); setProofs([]); setNote(''); setLegalName(''); setRights(false);
    onSent();
  }

  return (
    <form onSubmit={submit} className="glass rounded-[28px] p-6 sm:p-7">
      <h2 className="h-display text-2xl">Request verification</h2>
      <p className="mt-1 text-sm text-soft">Tell admins who you are and where your music lives. You can keep uploading songs while you wait.</p>

      {declinedNote && (
        <div className="mt-4 rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-200 ring-1 ring-red-400/20">
          <p className="font-medium">Your last request was declined</p>
          <p className="mt-1 leading-relaxed text-red-200/85">{declinedNote}</p>
          <p className="mt-1 leading-relaxed text-red-200/85">Update your details and send it again below.</p>
        </div>
      )}

      <fieldset className="mt-5">
        <legend className="text-sm font-medium text-soft">I&apos;m sending this as</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {ACT_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setActType(t.value)}
              aria-pressed={actType === t.value}
              className={clsx(
                'rounded-full px-4 py-2 text-sm font-medium transition',
                actType === t.value ? 'bg-white text-black' : 'bg-white/[0.06] text-soft ring-1 ring-white/10 hover:bg-white/[0.1] hover:text-white',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="mt-5 block">
        <span className="text-sm font-medium text-soft">Real or legal name <span className="text-muted">(optional)</span></span>
        <input className="input mt-2" maxLength={80} value={legalName} onChange={(e) => setLegalName(e.target.value)} placeholder="The name on your distributor account" autoComplete="name" />
      </label>

      <div className="mt-5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-soft">Links to your music or socials</span>
          {links.length < MAX_LINKS && (
            <button type="button" onClick={() => setLinks((ls) => [...ls, ''])} className="flex items-center gap-1 text-xs font-medium text-aura-cyan hover:underline">
              <Plus className="h-3.5 w-3.5" /> Add link
            </button>
          )}
        </div>
        <div className="mt-2 flex flex-col gap-2">
          {links.map((l, i) => (
            <div key={i} className="flex items-center gap-2">
              <Link2 className="ml-1 h-4 w-4 shrink-0 text-muted" />
              <input
                className="input"
                inputMode="url"
                maxLength={300}
                value={l}
                onChange={(e) => setLink(i, e.target.value)}
                placeholder={i === 0 ? 'https://open.spotify.com/artist/…' : 'https://instagram.com/…'}
                aria-label={`Link ${i + 1}`}
              />
              {links.length > 1 && (
                <button type="button" onClick={() => setLinks((ls) => ls.filter((_, idx) => idx !== i))} className="icon-btn h-9 w-9 shrink-0 hover:text-red-300" aria-label={`Remove link ${i + 1}`}>
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5">
        <span className="text-sm font-medium text-soft">Screenshots <span className="text-muted">(optional, up to {MAX_PROOFS})</span></span>
        <div className="mt-2 flex flex-wrap gap-3">
          {proofs.map((u) => (
            <div key={u} className="relative h-24 w-24 overflow-hidden rounded-2xl ring-1 ring-white/10">
              <img src={u} alt="Verification screenshot you attached" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => setProofs((p) => p.filter((x) => x !== u))}
                className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur transition hover:bg-red-500/80"
                aria-label="Remove screenshot"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {proofs.length < MAX_PROOFS && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-white/20 bg-white/[0.04] text-xs text-soft transition hover:bg-white/[0.07] disabled:opacity-60"
            >
              {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
              {uploading ? 'Uploading' : 'Add image'}
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={addProofs} />
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          Distributor dashboard, Spotify for Artists, YouTube Studio… stored on Auralis media storage, so don&apos;t include private documents.
        </p>
      </div>

      <label className="mt-5 block">
        <span className="text-sm font-medium text-soft">Anything else admins should know <span className="text-muted">(optional)</span></span>
        <textarea className="input mt-2 min-h-[100px]" maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Awards, notable releases, gigs, labels you work with…" />
      </label>

      <label className="mt-4 flex items-start gap-3 text-sm text-soft">
        <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-0.5 h-4 w-4 accent-violet-500" />
        The details above are true and I made, or own the rights to, the music I release on Auralis.
      </label>

      {err && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{err}</p>}

      <button disabled={!rights || busy || uploading} className="btn-aura mt-5 w-full py-3">
        {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending…</> : <><Send className="h-4 w-4" /> Send for review</>}
      </button>
    </form>
  );
}
