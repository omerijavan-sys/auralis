'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { BadgeCheck, Ban, Loader2, Search } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { DEMO } from '@/lib/env';
import { demoArtists } from '@/lib/admin-demo';
import { isMissingSchema, type AdminArtist } from '@/lib/admin-types';
import { fmtDate } from '@/lib/format';
import { Avatar } from '@/components/Shell';
import { BanDialog, Chip, Empty, Notice } from './ui';

export function ArtistsTab({ onChanged }: { onChanged: () => void }) {
  const [rows, setRows] = useState<AdminArtist[] | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banTarget, setBanTarget] = useState<AdminArtist | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    if (DEMO) { setRows(demoArtists); setNeedsSetup(false); return; }
    const { data, error } = await supabaseBrowser()
      .from('auralis_artists')
      .select('user_id, stage_name, username, avatar_url, verified, created_at')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) {
      setNeedsSetup(isMissingSchema(error));
      setRows([]);
      return;
    }
    setRows((data ?? []) as AdminArtist[]);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^@/, '');
    const list = rows ?? [];
    if (!q) return list;
    return list.filter((a) => a.stage_name.toLowerCase().includes(q) || (a.username ?? '').toLowerCase().includes(q));
  }, [rows, query]);

  async function toggleTick(a: AdminArtist) {
    const next = !a.verified;
    const handle = a.username ? `@${a.username}` : a.stage_name;
    setBusyId(a.user_id);
    setMsg(null);
    if (DEMO) {
      setRows((prev) => (prev ?? []).map((x) => (x.user_id === a.user_id ? { ...x, verified: next } : x)));
      setBusyId(null);
      setMsg({ kind: 'ok', text: next ? `Gave ${handle} a blue tick on Auralis and Primegram.` : `Removed ${handle}'s blue tick.` });
      return;
    }
    const { error } = await supabaseBrowser().rpc('auralis_admin_set_tick', { _user: a.user_id, _on: next });
    setBusyId(null);
    if (error) return setMsg({ kind: 'error', text: error.message });
    setMsg({ kind: 'ok', text: next ? `Gave ${handle} a blue tick on Auralis and Primegram.` : `Removed ${handle}'s blue tick.` });
    load();
    onChanged();
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative block w-full sm:max-w-xs">
          <span className="sr-only">Search artists</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input className="input pl-11" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search stage name or @username" maxLength={80} />
        </label>
        <p className="text-xs text-muted">A blue tick here is the same tick fans see on Primegram.</p>
      </div>

      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      {needsSetup ? (
        <div className="glass rounded-[28px]"><Empty>Artists appear once the database update is applied.</Empty></div>
      ) : rows === null ? (
        <div className="skeleton h-56 rounded-[28px]" />
      ) : (
        <div className="glass rounded-[28px] p-2">
          {filtered.length === 0 ? (
            <Empty>{query ? 'No artists match that search.' : 'No artists yet.'}</Empty>
          ) : filtered.map((a) => (
            <div key={a.user_id} className="flex flex-wrap items-center gap-3 rounded-2xl px-3 py-3 transition hover:bg-white/[0.04]">
              <Avatar src={a.avatar_url} name={a.stage_name} size={40} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 font-medium">
                  <span className="truncate">{a.stage_name}</span>
                  {a.verified && <BadgeCheck className="h-4 w-4 shrink-0 text-aura-cyan" aria-label="Verified artist" />}
                </p>
                <p className="truncate text-xs text-soft">
                  {a.username
                    ? <Link href={`/a/${a.username}`} target="_blank" className="hover:text-aura-cyan hover:underline">@{a.username}</Link>
                    : 'No username'} · joined {fmtDate(a.created_at)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Chip tone={a.verified ? 'cyan' : 'neutral'}>{a.verified ? 'Blue tick' : 'Unverified'}</Chip>
                <button
                  disabled={busyId === a.user_id}
                  onClick={() => toggleTick(a)}
                  className={clsx('btn-glass px-4 py-2 text-xs', !a.verified && 'text-aura-cyan')}
                >
                  {busyId === a.user_id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <BadgeCheck className="h-3.5 w-3.5" />}
                  {a.verified ? 'Remove tick' : 'Give tick'}
                </button>
                <button onClick={() => setBanTarget(a)} className="btn-glass px-4 py-2 text-xs text-red-300 hover:text-red-200" aria-label={`Ban ${a.stage_name}`}>
                  <Ban className="h-3.5 w-3.5" /> Ban
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {banTarget && (
        <BanDialog
          target={banTarget}
          onClose={() => setBanTarget(null)}
          onDone={(t) => {
            setMsg({ kind: 'ok', text: `Banned ${t.username ? `@${t.username}` : t.display_name ?? 'the account'} across Primegram. Their live songs are hidden.` });
            load();
            onChanged();
          }}
        />
      )}
    </div>
  );
}
