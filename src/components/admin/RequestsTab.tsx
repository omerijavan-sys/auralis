'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { BadgeCheck, Check, ExternalLink, Loader2, X } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { DEMO } from '@/lib/env';
import { demoRequests } from '@/lib/admin-demo';
import { actTypeLabel, isMissingSchema, type VerificationRequest } from '@/lib/admin-types';
import { fmtDate, timeAgo } from '@/lib/format';
import { Avatar } from '@/components/Shell';
import { Chip, Empty, Notice } from './ui';

type Filter = 'pending' | 'approved' | 'rejected' | 'all';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Declined' },
  { id: 'all', label: 'All' },
];

const EMBED = 'id, artist_id, status, act_type, legal_name, links, proof_urls, note, admin_note, reviewed_by, reviewed_at, created_at, artist:auralis_artists(stage_name, username, avatar_url, verified)';

export function RequestsTab({ onChanged }: { onChanged: () => void }) {
  const [filter, setFilter] = useState<Filter>('pending');
  const [rows, setRows] = useState<VerificationRequest[] | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [declining, setDeclining] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    if (DEMO) {
      setRows(demoRequests.filter((r) => filter === 'all' || r.status === filter));
      setNeedsSetup(false);
      return;
    }
    const base = supabaseBrowser().from('auralis_verification_requests').select(EMBED);
    const query = filter === 'all' ? base : base.eq('status', filter);
    const { data, error } = await query.order('created_at', { ascending: false }).limit(100);
    if (error) {
      setNeedsSetup(isMissingSchema(error));
      setRows([]);
      return;
    }
    setRows((data ?? []) as unknown as VerificationRequest[]);
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  async function review(req: VerificationRequest, approve: boolean) {
    const note = (notes[req.id] ?? '').trim();
    const handle = req.artist?.username ? `@${req.artist.username}` : req.artist?.stage_name ?? 'the artist';
    if (!approve && note.length < 3) return setMsg({ kind: 'error', text: 'Tell the artist why it was declined.' });
    setBusyId(req.id);
    setMsg(null);

    if (DEMO) {
      setRows((prev) => (prev ?? [])
        .map((r) => (r.id === req.id ? { ...r, status: approve ? 'approved' : 'rejected', admin_note: approve ? null : note, reviewed_at: new Date().toISOString() } as VerificationRequest : r))
        .filter((r) => filter === 'all' || r.status === filter));
      setBusyId(null);
      setDeclining(null);
      setMsg({ kind: 'ok', text: approve ? `Approved ${handle}. Blue tick is live on Auralis and Primegram.` : `Declined ${handle} — they can see your note.` });
      return;
    }

    const { error } = await supabaseBrowser().rpc('auralis_admin_review_verification', {
      _id: req.id,
      _approve: approve,
      _note: approve ? null : note,
    });
    setBusyId(null);
    if (error) return setMsg({ kind: 'error', text: error.message });
    setDeclining(null);
    setRows(null);
    await Promise.all([load(), Promise.resolve(onChanged())]);
    setMsg({ kind: 'ok', text: approve ? `Approved ${handle}. Blue tick is live on Auralis and Primegram.` : `Declined ${handle} — they can see your note.` });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Request status" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => { setFilter(f.id); setRows(null); setDeclining(null); }}
              className={clsx(
                'rounded-full px-4 py-1.5 text-sm font-medium transition',
                filter === f.id ? 'bg-white text-black' : 'glass-pill text-soft hover:text-white',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted">Approving adds the blue tick to the artist page and Primegram profile.</p>
      </div>

      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      {needsSetup ? (
        <div className="glass rounded-[28px]"><Empty>Verification requests appear once the database update is applied.</Empty></div>
      ) : rows === null ? (
        <div className="skeleton h-40 rounded-[28px]" />
      ) : rows.length === 0 ? (
        <div className="glass rounded-[28px]"><Empty>{filter === 'pending' ? 'No requests waiting. The queue is clear.' : 'Nothing here yet.'}</Empty></div>
      ) : (
        <div className="flex flex-col gap-4">
          {rows.map((r) => (
            <article key={r.id} className="glass rounded-[28px] p-5 sm:p-6">
              <div className="flex flex-wrap items-start gap-4">
                <Avatar src={r.artist?.avatar_url} name={r.artist?.stage_name ?? 'Artist'} size={48} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h3 className="h-display text-lg">{r.artist?.stage_name ?? 'Artist'}</h3>
                    {r.artist?.verified && <BadgeCheck className="h-4 w-4 text-aura-cyan" aria-label="Already verified" />}
                    {r.artist?.username && (
                      <Link href={`/a/${r.artist.username}`} target="_blank" className="text-sm text-aura-cyan hover:underline">
                        @{r.artist.username}
                      </Link>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-soft">
                    Sent {timeAgo(r.created_at)} · {actTypeLabel(r.act_type)}{r.legal_name ? ` · ${r.legal_name}` : ''}
                  </p>
                </div>
                <Chip tone={r.status === 'pending' ? 'gold' : r.status === 'approved' ? 'cyan' : 'red'}>
                  {r.status === 'pending' ? 'Pending' : r.status === 'approved' ? 'Approved' : 'Declined'}
                </Chip>
              </div>

              {r.note && <p className="mt-4 rounded-2xl bg-white/[0.04] p-4 text-sm leading-relaxed text-soft">{r.note}</p>}

              {(r.links.length > 0 || r.proof_urls.length > 0) && (
                <div className="mt-4 flex flex-col gap-3">
                  {r.links.length > 0 && (
                    <ul className="flex flex-col gap-1.5">
                      {r.links.map((l) => (
                        <li key={l}>
                          <a href={l} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-aura-cyan hover:underline">
                            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{l.replace(/^https:\/\//, '')}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                  {r.proof_urls.length > 0 && (
                    <div className="flex flex-wrap gap-3">
                      {r.proof_urls.map((u) => (
                        <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-2xl ring-1 ring-white/10 transition hover:ring-aura-cyan/50">
                          <img src={u} alt={`Verification screenshot from ${r.artist?.username ?? 'artist'}`} className="h-24 w-24 object-cover" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {r.status === 'pending' ? (
                declining === r.id ? (
                  <div className="mt-5">
                    <label className="block">
                      <span className="text-sm font-medium text-soft">Reason for declining (the artist sees this)</span>
                      <textarea
                        autoFocus
                        className="input mt-2 min-h-[90px]"
                        maxLength={600}
                        value={notes[r.id] ?? ''}
                        onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))}
                        placeholder="e.g. Add a link to a released song we can check"
                      />
                    </label>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button disabled={busyId === r.id || (notes[r.id] ?? '').trim().length < 3} onClick={() => review(r, false)} className="btn bg-red-500/85 text-white hover:bg-red-500">
                        {busyId === r.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />} Decline request
                      </button>
                      <button onClick={() => setDeclining(null)} className="btn-glass">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 flex flex-wrap gap-2">
                    <button disabled={busyId === r.id} onClick={() => review(r, true)} className="btn-aura">
                      {busyId === r.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Approve + blue tick
                    </button>
                    <button disabled={busyId === r.id} onClick={() => { setDeclining(r.id); setNotes((n) => ({ ...n, [r.id]: '' })); }} className="btn-glass">
                      <X className="h-4 w-4" /> Decline
                    </button>
                  </div>
                )
              ) : (
                <div className="mt-4 flex flex-col gap-2">
                  {r.admin_note && <p className="rounded-xl bg-white/[0.04] px-3 py-2 text-sm leading-relaxed text-soft">&ldquo;{r.admin_note}&rdquo;</p>}
                  <p className="text-xs text-muted">Reviewed {r.reviewed_at ? fmtDate(r.reviewed_at) : '—'}</p>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
