'use client';
import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, Ban, Loader2, Search, ShieldCheck } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { DEMO } from '@/lib/env';
import { demoBans, demoFoundUsers } from '@/lib/admin-demo';
import { isMissingSchema, type BanRow, type FoundUser } from '@/lib/admin-types';
import { fmtDate, timeAgo } from '@/lib/format';
import { Avatar } from '@/components/Shell';
import { BanDialog, Chip, Empty, Notice, type BanTarget } from './ui';

export function UsersTab({ onChanged }: { onChanged: () => void }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<FoundUser[] | null>(null);
  const [bans, setBans] = useState<BanRow[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [banTarget, setBanTarget] = useState<BanTarget | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const loadBans = useCallback(async () => {
    if (DEMO) { setBans(demoBans); setNeedsSetup(false); return; }
    const { data, error } = await supabaseBrowser().rpc('auralis_admin_list_bans');
    if (error) {
      setNeedsSetup(isMissingSchema(error));
      setBans([]);
      return;
    }
    setBans((data ?? []) as BanRow[]);
  }, []);

  useEffect(() => { loadBans(); }, [loadBans]);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    const term = q.trim();
    if (term.length < 2) {
      setMsg({ kind: 'error', text: 'Type at least 2 characters of a username, display name or user id.' });
      return;
    }
    setMsg(null);
    if (DEMO) {
      const t = term.toLowerCase().replace(/^@/, '');
      setResults(demoFoundUsers.filter((u) =>
        (u.username ?? '').toLowerCase().includes(t) || (u.display_name ?? '').toLowerCase().includes(t) || u.user_id === term));
      return;
    }
    setSearching(true);
    const { data, error } = await supabaseBrowser().rpc('auralis_admin_find_users', { _q: term });
    setSearching(false);
    if (error) {
      setNeedsSetup(isMissingSchema(error));
      if (!isMissingSchema(error)) setMsg({ kind: 'error', text: error.message });
      return;
    }
    setResults((data ?? []) as FoundUser[]);
  }

  async function unban(u: BanTarget) {
    setBusyId(u.user_id);
    setMsg(null);
    if (DEMO) {
      setBans((prev) => (prev ?? []).filter((b) => b.user_id !== u.user_id));
      setResults((prev) => prev?.map((r) => (r.user_id === u.user_id ? { ...r, banned: false, ban_reason: null, ban_until: null } : r)) ?? prev);
      setBusyId(null);
      setMsg({ kind: 'ok', text: `Lifted the ban on ${u.username ? `@${u.username}` : 'the account'}.` });
      return;
    }
    const { error } = await supabaseBrowser().rpc('auralis_admin_unban', { _user: u.user_id });
    setBusyId(null);
    if (error) return setMsg({ kind: 'error', text: error.message });
    setMsg({ kind: 'ok', text: `Lifted the ban on ${u.username ? `@${u.username}` : 'the account'}.` });
    setResults((prev) => prev?.map((r) => (r.user_id === u.user_id ? { ...r, banned: false, ban_reason: null, ban_until: null } : r)) ?? prev);
    loadBans();
    onChanged();
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="glass rounded-[28px] p-5 sm:p-6">
        <h2 className="h-display text-2xl">Find an account</h2>
        <p className="mt-1 text-sm text-soft">Search any Primegram account to ban or unban it. Bans apply across every Primegram app.</p>
        <form onSubmit={search} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <label className="relative block flex-1">
            <span className="sr-only">Search Primegram accounts</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input className="input pl-11" value={q} onChange={(e) => setQ(e.target.value)} placeholder="@username, display name or user id" maxLength={80} />
          </label>
          <button disabled={searching} className="btn-aura shrink-0">
            {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Search
          </button>
        </form>

        {msg && <div className="mt-4"><Notice kind={msg.kind}>{msg.text}</Notice></div>}

        {results !== null && (
          <div className="mt-4 flex flex-col gap-2">
            {results.length === 0 ? (
              <Empty>No accounts match that search.</Empty>
            ) : results.map((u) => (
              <div key={u.user_id} className="flex flex-wrap items-center gap-3 rounded-2xl px-3 py-3 ring-1 ring-white/[0.06]">
                <Avatar src={u.avatar_url} name={u.display_name ?? u.username ?? 'User'} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{u.display_name ?? u.username ?? 'Account'}</p>
                  <p className="truncate text-xs text-soft">{u.username ? `@${u.username}` : 'No username'}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {u.blue_tick && <Chip tone="cyan"><BadgeCheck className="h-3 w-3" /> Blue tick</Chip>}
                  {u.is_artist && <Chip tone="violet">{u.artist_verified ? 'Verified artist' : 'Artist'}</Chip>}
                  {u.banned && <Chip tone="red"><Ban className="h-3 w-3" /> Banned</Chip>}
                  {u.banned ? (
                    <button disabled={busyId === u.user_id} onClick={() => unban(u)} className="btn-glass px-4 py-2 text-xs text-emerald-300 hover:text-emerald-200">
                      {busyId === u.user_id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />} Unban
                    </button>
                  ) : (
                    <button onClick={() => setBanTarget(u)} className="btn-glass px-4 py-2 text-xs text-red-300 hover:text-red-200">
                      <Ban className="h-3.5 w-3.5" /> Ban
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between px-1">
          <h2 className="h-display text-2xl">Active bans</h2>
          <p className="text-xs text-muted">{bans ? bans.length : 0} on record</p>
        </div>
        <div className="glass mt-3 rounded-[28px] p-2">
          {needsSetup ? (
            <Empty>Active bans appear once the database update is applied.</Empty>
          ) : bans === null ? (
            <div className="skeleton m-2 h-32 rounded-2xl" />
          ) : bans.length === 0 ? (
            <Empty>No active bans. All clear.</Empty>
          ) : bans.map((b) => (
            <div key={b.user_id} className="flex flex-wrap items-center gap-3 rounded-2xl px-3 py-3 transition hover:bg-white/[0.04]">
              <Avatar src={b.avatar_url} name={b.display_name ?? b.username ?? 'User'} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {b.display_name ?? b.username ?? 'Account'}
                  {b.username && <span className="ml-1.5 text-sm font-normal text-soft">@{b.username}</span>}
                </p>
                <p className="truncate text-xs text-soft">
                  &ldquo;{b.reason ?? 'No reason recorded'}&rdquo; · banned {timeAgo(b.banned_at)} by {b.banned_by ? `@${b.banned_by}` : 'an admin'}
                </p>
              </div>
              <Chip tone={b.expires_at ? 'gold' : 'red'}>{b.expires_at ? `Until ${fmtDate(b.expires_at)}` : 'Permanent'}</Chip>
              <button disabled={busyId === b.user_id} onClick={() => unban(b)} className="btn-glass px-4 py-2 text-xs text-emerald-300 hover:text-emerald-200">
                {busyId === b.user_id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />} Unban
              </button>
            </div>
          ))}
        </div>
      </section>

      {banTarget && (
        <BanDialog
          target={banTarget}
          onClose={() => setBanTarget(null)}
          onDone={(t) => {
            setMsg({ kind: 'ok', text: `Banned ${t.username ? `@${t.username}` : t.display_name ?? 'the account'} across Primegram.` });
            setResults((prev) => prev?.map((r) => (r.user_id === t.user_id ? { ...r, banned: true } : r)) ?? prev);
            loadBans();
            onChanged();
          }}
        />
      )}
    </div>
  );
}
