'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { Activity, ClipboardList, LayoutDashboard, Loader2, Lock, Mic2, Music2, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { DEMO } from '@/lib/env';
import { supabaseBrowser } from '@/lib/supabase/client';
import { demoOverview } from '@/lib/admin-demo';
import { isMissingSchema, type AdminOverview } from '@/lib/admin-types';
import { fmtCount } from '@/lib/format';
import { Chip, Notice } from './ui';
import { RequestsTab } from './RequestsTab';
import { ArtistsTab } from './ArtistsTab';
import { TracksTab } from './TracksTab';
import { UsersTab } from './UsersTab';
import { ActivityTab } from './ActivityTab';

type TabId = 'overview' | 'requests' | 'artists' | 'songs' | 'users' | 'activity';

const TABS: { id: TabId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'requests', label: 'Requests', icon: ClipboardList },
  { id: 'artists', label: 'Artists', icon: Mic2 },
  { id: 'songs', label: 'Songs', icon: Music2 },
  { id: 'users', label: 'Users & bans', icon: Users },
  { id: 'activity', label: 'Activity', icon: Activity },
];

export function AdminPanel() {
  const { me, loading } = useAuth();
  const [tab, setTab] = useState<TabId>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    if (!me?.admin) return;
    if (DEMO) { setOverview(demoOverview); setNeedsSetup(false); return; }
    const { data, error } = await supabaseBrowser().rpc('auralis_admin_overview');
    if (error) {
      setNeedsSetup(isMissingSchema(error));
      if (!isMissingSchema(error)) setLoadErr(error.message);
      return;
    }
    setLoadErr(null);
    setOverview(data as unknown as AdminOverview);
  }, [me]);

  useEffect(() => {
    if (!loading) loadOverview();
  }, [loading, loadOverview]);

  if (loading) return <div className="pt-6"><div className="skeleton h-72 rounded-[32px]" /></div>;

  if (!me) {
    return (
      <div className="glass mt-2 rounded-[28px] p-6 sm:p-8">
        <p className="eyebrow flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-aura-gold" /> Auralis Admin</p>
        <h1 className="h-display mt-2 text-3xl sm:text-4xl">Sign in with your Primegram staff account</h1>
        <p className="mt-2 max-w-lg text-sm text-soft">The admin panel is only for Primegram admins and moderators.</p>
        <Link href="/login?next=/admin" className="btn-aura mt-5">Sign in</Link>
      </div>
    );
  }

  if (!me.admin) {
    return (
      <div className="glass mt-2 rounded-[28px] p-6 sm:p-8">
        <p className="eyebrow flex items-center gap-2"><Lock className="h-4 w-4 text-aura-gold" /> Auralis Admin</p>
        <h1 className="h-display mt-2 text-3xl sm:text-4xl">Admins only</h1>
        <p className="mt-2 max-w-lg text-sm text-soft">This panel is for Primegram admins and moderators. If you were given admin access recently, sign out and back in so the new role loads.</p>
        <Link href="/" className="btn-glass mt-5">Back to Auralis</Link>
      </div>
    );
  }

  return (
    <div className="pt-2 lg:pt-0">
      <section className="glass relative overflow-hidden rounded-[32px] p-6 sm:p-8">
        <div aria-hidden className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-gradient-to-br from-aura-gold/60 via-aura-pink/40 to-aura-violet/60 opacity-50 blur-[90px]" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-aura-gold" /> Auralis Admin</p>
            <h1 className="h-display mt-2 text-3xl sm:text-4xl">Keep the originals <span className="text-aura">real.</span></h1>
            <p className="mt-2 max-w-xl text-sm text-soft">Verify artists, hand out blue ticks, moderate songs and keep Primegram bans in sync.</p>
          </div>
          <Chip tone={me.admin === 'admin' ? 'gold' : 'neutral'}>
            {me.admin === 'admin' ? 'Admin' : 'Moderator'}{me.username ? ` · @${me.username}` : ''}
          </Chip>
        </div>
      </section>

      <div role="tablist" aria-label="Admin sections" className="no-scrollbar mt-6 flex gap-2 overflow-x-auto pb-1">
        {TABS.map(({ id, label, icon: Icon }) => {
          const on = tab === id;
          const pending = id === 'requests' ? overview?.pending_requests ?? 0 : 0;
          return (
            <button
              key={id}
              role="tab"
              aria-selected={on}
              onClick={() => setTab(id)}
              className={clsx(
                'flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition',
                on ? 'bg-white text-black shadow-[0_6px_20px_-6px_rgba(255,255,255,.45)]' : 'glass-pill text-soft hover:text-white',
              )}
            >
              <Icon className="h-4 w-4" /> {label}
              {pending > 0 && (
                <span className={clsx('inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-bold', on ? 'bg-black text-white' : 'bg-aura-gold text-black')}>
                  {pending}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {needsSetup && (
        <div className="mt-4">
          <Notice kind="info">
            The new admin tools need the Auralis database update. Apply{' '}
            <code className="break-all font-mono text-xs">supabase/migrations/20261229120000_auralis_verification_admin.sql</code>{' '}
            to the Primegram Supabase project, then reload this page.
          </Notice>
        </div>
      )}
      {loadErr && <div className="mt-4"><Notice kind="error">{loadErr}</Notice></div>}

      <div className="mt-6">
        {tab === 'overview' && <OverviewTab overview={overview} needsSetup={needsSetup} onJump={setTab} />}
        {tab === 'requests' && <RequestsTab onChanged={loadOverview} />}
        {tab === 'artists' && <ArtistsTab onChanged={loadOverview} />}
        {tab === 'songs' && <TracksTab onChanged={loadOverview} />}
        {tab === 'users' && <UsersTab onChanged={loadOverview} />}
        {tab === 'activity' && <ActivityTab />}
      </div>
    </div>
  );
}

function OverviewTab({ overview, needsSetup, onJump }: { overview: AdminOverview | null; needsSetup: boolean; onJump: (t: TabId) => void }) {
  if (!overview) {
    return (
      <div className="glass rounded-[28px] p-6 sm:p-8">
        {needsSetup ? (
          <p className="text-sm text-soft">Stats appear once the database update above is applied.</p>
        ) : (
          <p className="flex items-center gap-2 text-sm text-soft"><Loader2 className="h-4 w-4 animate-spin" /> Loading stats…</p>
        )}
      </div>
    );
  }

  const stats: { label: string; value: string | number; hint: string; tone?: 'gold' | 'cyan' }[] = [
    { label: 'Pending requests', value: overview.pending_requests, hint: overview.pending_requests ? 'Waiting for review' : 'Queue is clear', tone: 'gold' },
    { label: 'Verified artists', value: overview.verified_artists, hint: `of ${fmtCount(overview.artists)} artist pages`, tone: 'cyan' },
    { label: 'Live songs', value: fmtCount(overview.tracks_live), hint: `${overview.tracks_hidden} hidden · ${overview.tracks_removed} removed` },
    { label: 'Total plays', value: fmtCount(overview.total_plays), hint: 'Across every song' },
    { label: 'Banned accounts', value: overview.banned_users, hint: 'Active across Primegram' },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      {stats.map((s) => (
        <div key={s.label} className="glass rounded-[24px] p-5">
          <p className={clsx('h-display text-3xl', s.tone === 'gold' && 'text-aura-gold', s.tone === 'cyan' && 'text-aura-cyan')}>{s.value}</p>
          <p className="mt-0.5 text-sm font-medium">{s.label}</p>
          <p className="mt-0.5 text-xs text-soft">{s.hint}</p>
        </div>
      ))}
      <div className="col-span-2 flex flex-col items-start justify-between gap-3 rounded-[24px] bg-white/[0.04] p-5 ring-1 ring-white/10 lg:col-span-5 lg:flex-row lg:items-center">
        <p className="text-sm text-soft">
          {overview.pending_requests
            ? `${overview.pending_requests} artist${overview.pending_requests === 1 ? '' : 's'} waiting for verification.`
            : 'No verification requests waiting. Open Artists to hand out a blue tick directly.'}
        </p>
        <button onClick={() => onJump(overview.pending_requests ? 'requests' : 'artists')} className="btn-aura shrink-0">
          {overview.pending_requests ? 'Review requests' : 'Open artists'}
        </button>
      </div>
    </div>
  );
}
