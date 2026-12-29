'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { BadgeCheck, EyeOff, Loader2, RotateCcw, Search, Trash2 } from 'lucide-react';
import { Artwork } from '@/components/Artwork';
import { supabaseBrowser } from '@/lib/supabase/client';
import { DEMO } from '@/lib/env';
import { demoTracks } from '@/lib/admin-demo';
import { isMissingSchema, type AdminTrack, type TrackStatus } from '@/lib/admin-types';
import { fmtCount, fmtTime, timeAgo } from '@/lib/format';
import { Chip, Empty, Notice } from './ui';

type Filter = TrackStatus | 'all';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'live', label: 'Live' },
  { id: 'hidden', label: 'Hidden' },
  { id: 'removed', label: 'Removed' },
  { id: 'all', label: 'All' },
];

const SELECT = 'id, artist_id, title, genre, cover_url, duration_s, play_count, like_count, status, created_at, artist:auralis_artists(stage_name, username, verified)';

const ACTION_TEXT: Record<TrackStatus, string> = {
  live: 'Restored the song. It is live on Auralis again.',
  hidden: 'Hid the song. It no longer plays or shows in public lists.',
  removed: 'Removed the song from Auralis.',
};

export function TracksTab({ onChanged }: { onChanged: () => void }) {
  const [filter, setFilter] = useState<Filter>('live');
  const [rows, setRows] = useState<AdminTrack[] | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    if (DEMO) {
      setRows(demoTracks.filter((t) => filter === 'all' || t.status === filter));
      setNeedsSetup(false);
      return;
    }
    const base = supabaseBrowser().from('auralis_tracks').select(SELECT);
    const query2 = filter === 'all' ? base : base.eq('status', filter);
    const { data, error } = await query2.order('created_at', { ascending: false }).limit(100);
    if (error) {
      setNeedsSetup(isMissingSchema(error));
      setRows([]);
      return;
    }
    setRows((data ?? []) as unknown as AdminTrack[]);
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows ?? [];
    if (!q) return list;
    return list.filter((t) => t.title.toLowerCase().includes(q) || (t.artist?.stage_name ?? '').toLowerCase().includes(q) || (t.artist?.username ?? '').toLowerCase().includes(q));
  }, [rows, query]);

  async function setStatus(track: AdminTrack, status: TrackStatus) {
    setBusyId(track.id);
    setMsg(null);
    if (DEMO) {
      setRows((prev) => (prev ?? [])
        .map((t) => (t.id === track.id ? { ...t, status } : t))
        .filter((t) => filter === 'all' || t.status === filter));
      setBusyId(null);
      setMsg({ kind: 'ok', text: `${ACTION_TEXT[status]} (${track.title})` });
      return;
    }
    const { error } = await supabaseBrowser().rpc('auralis_admin_set_track_status', { _track: track.id, _status: status });
    setBusyId(null);
    if (error) return setMsg({ kind: 'error', text: error.message });
    setMsg({ kind: 'ok', text: `${ACTION_TEXT[status]} (${track.title})` });
    setRows(null);
    await Promise.all([load(), Promise.resolve(onChanged())]);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="tablist" aria-label="Song status" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => { setFilter(f.id); setRows(null); }}
              className={clsx(
                'rounded-full px-4 py-1.5 text-sm font-medium transition',
                filter === f.id ? 'bg-white text-black' : 'glass-pill text-soft hover:text-white',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <label className="relative block w-full lg:max-w-xs">
          <span className="sr-only">Search songs or artists</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input className="input py-2.5 pl-11" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search title or artist" maxLength={80} />
        </label>
      </div>

      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      {needsSetup ? (
        <div className="glass rounded-[28px]"><Empty>Songs appear once the database update is applied.</Empty></div>
      ) : rows === null ? (
        <div className="skeleton h-56 rounded-[28px]" />
      ) : (
        <div className="glass rounded-[28px] p-2">
          {filtered.length === 0 ? (
            <Empty>{query ? 'No songs match that search.' : filter === 'live' ? 'No live songs yet.' : `No ${filter} songs.`}</Empty>
          ) : filtered.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center gap-3 rounded-2xl px-3 py-3 transition hover:bg-white/[0.04]">
              <Artwork src={t.cover_url} seed={t.id} className="h-12 w-12 shrink-0" rounded="rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{t.title}</p>
                <p className="flex items-center gap-1 truncate text-xs text-soft">
                  <span className="truncate">{t.artist?.stage_name ?? 'Unknown artist'}</span>
                  {t.artist?.verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-aura-cyan" aria-label="Verified artist" />}
                  <span className="shrink-0">· {t.genre || 'No genre'}</span>
                </p>
                <p className="text-xs text-muted">{fmtCount(t.play_count)} plays · {fmtCount(t.like_count)} likes · {fmtTime(t.duration_s)} · {timeAgo(t.created_at)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Chip tone={t.status === 'live' ? 'cyan' : t.status === 'hidden' ? 'gold' : 'red'}>{t.status}</Chip>
                {t.status === 'live' && (
                  <button disabled={busyId === t.id} onClick={() => setStatus(t, 'hidden')} className="btn-glass px-4 py-2 text-xs">
                    {busyId === t.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <EyeOff className="h-3.5 w-3.5" />} Hide
                  </button>
                )}
                {t.status === 'hidden' && (
                  <button disabled={busyId === t.id} onClick={() => setStatus(t, 'removed')} className="btn-glass px-4 py-2 text-xs text-red-300 hover:text-red-200">
                    {busyId === t.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} Remove
                  </button>
                )}
                {t.status !== 'live' && (
                  <button disabled={busyId === t.id} onClick={() => setStatus(t, 'live')} className="btn-glass px-4 py-2 text-xs text-aura-cyan">
                    {busyId === t.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />} Restore
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
