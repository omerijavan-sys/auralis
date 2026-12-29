'use client';
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Ban, Loader2, X } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { DEMO } from '@/lib/env';
import { Notice } from './primitives';

const TONES = {
  neutral: 'bg-white/[0.06] text-soft ring-white/10',
  gold: 'bg-aura-gold/10 text-aura-gold ring-aura-gold/25',
  cyan: 'bg-aura-cyan/10 text-aura-cyan ring-aura-cyan/25',
  red: 'bg-red-500/10 text-red-300 ring-red-400/25',
  violet: 'bg-aura-violet/15 text-fuchsia-200 ring-aura-violet/30',
} as const;

export function Chip({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: keyof typeof TONES }) {
  return (
    <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ring-1', TONES[tone])}>
      {children}
    </span>
  );
}

export { Notice };

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-10 text-center text-sm text-soft">{children}</p>;
}

export interface BanTarget {
  user_id: string;
  username?: string | null;
  display_name?: string | null;
}

/** Ban dialog: Primegram's user_bans plus hiding the artist's live songs. */
export function BanDialog({ target, onClose, onDone }: { target: BanTarget; onClose: () => void; onDone: (target: BanTarget) => void }) {
  const [reason, setReason] = useState('');
  const [days, setDays] = useState('30');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (reason.trim().length < 3) return setErr('Give a short reason for the ban');
    if (DEMO) { onDone(target); onClose(); return; }
    setBusy(true);
    const { error } = await supabaseBrowser().rpc('auralis_admin_ban', {
      _user: target.user_id,
      _reason: reason.trim(),
      _days: days === 'forever' ? null : Number(days),
    });
    setBusy(false);
    if (error) return setErr(error.message);
    onDone(target);
    onClose();
  }

  const who = target.username ? `@${target.username}` : target.display_name || 'this account';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <button aria-label="Close ban dialog" onClick={onClose} tabIndex={-1} className="absolute inset-0 cursor-default bg-black/65 backdrop-blur-sm" />
      <form role="dialog" aria-modal="true" aria-labelledby="ban-dialog-title" onSubmit={submit} className="glass-strong relative w-full max-w-md rounded-[28px] p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-red-500/10 text-red-300 ring-1 ring-red-400/25">
            <Ban className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="ban-dialog-title" className="h-display text-xl">Ban {who}</h2>
            <p className="mt-1 text-sm leading-relaxed text-soft">Locks the account across Primegram and Auralis, and hides their live Auralis songs.</p>
          </div>
          <button type="button" onClick={onClose} className="icon-btn -mr-2 -mt-2 shrink-0" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <label className="mt-4 block">
          <span className="text-sm font-medium text-soft">Reason (shown on their ban screen)</span>
          <textarea autoFocus required className="input mt-2 min-h-[90px]" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What did they do?" />
        </label>

        <label className="mt-4 block">
          <span className="text-sm font-medium text-soft">How long</span>
          <select className="input mt-2" value={days} onChange={(e) => setDays(e.target.value)}>
            <option value="1" className="bg-night">24 hours</option>
            <option value="7" className="bg-night">7 days</option>
            <option value="30" className="bg-night">30 days</option>
            <option value="365" className="bg-night">1 year</option>
            <option value="forever" className="bg-night">Permanent</option>
          </select>
        </label>

        {err && <div className="mt-4"><Notice kind="error">{err}</Notice></div>}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="btn-glass">Cancel</button>
          <button
            disabled={busy || reason.trim().length < 3}
            className="btn bg-red-500/85 text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />} Ban account
          </button>
        </div>
      </form>
    </div>
  );
}
