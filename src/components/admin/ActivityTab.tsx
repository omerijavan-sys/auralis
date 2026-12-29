'use client';
import { useEffect, useState } from 'react';
import { BadgeCheck, Ban, EyeOff, Music2, RotateCcw, ShieldCheck, Trash2, X } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { DEMO } from '@/lib/env';
import { demoLog } from '@/lib/admin-demo';
import { isMissingSchema, logLabel, type AdminLogRow } from '@/lib/admin-types';
import { timeAgo } from '@/lib/format';
import { Empty } from './ui';

function actionIcon(action: string) {
  if (action === 'verification_approved' || action === 'blue_tick_granted') return { Icon: BadgeCheck, tone: 'text-aura-cyan' };
  if (action === 'verification_rejected') return { Icon: X, tone: 'text-red-300' };
  if (action === 'blue_tick_removed') return { Icon: BadgeCheck, tone: 'text-soft' };
  if (action === 'user_banned') return { Icon: Ban, tone: 'text-red-300' };
  if (action === 'user_unbanned') return { Icon: ShieldCheck, tone: 'text-emerald-300' };
  if (action === 'track_hidden') return { Icon: EyeOff, tone: 'text-aura-gold' };
  if (action === 'track_live') return { Icon: RotateCcw, tone: 'text-aura-cyan' };
  if (action === 'track_removed') return { Icon: Trash2, tone: 'text-red-300' };
  return { Icon: Music2, tone: 'text-soft' };
}

function detailLine(row: AdminLogRow): string | null {
  const d = row.details ?? {};
  if (typeof d.reason === 'string' && d.reason) return `Reason: ${d.reason}`;
  if (typeof d.title === 'string' && d.title) return d.title;
  if (typeof d.act_type === 'string' && d.act_type) return `Sent as ${d.act_type}`;
  return null;
}

export function ActivityTab() {
  const [rows, setRows] = useState<AdminLogRow[] | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);

  useEffect(() => {
    if (DEMO) { setRows(demoLog); return; }
    supabaseBrowser()
      .from('auralis_admin_log')
      .select('id, actor, action, target_user, target_id, details, created_at')
      .order('created_at', { ascending: false })
      .limit(50)
      .then(({ data, error }) => {
        if (error) {
          setNeedsSetup(isMissingSchema(error));
          setRows([]);
          return;
        }
        setRows((data ?? []) as unknown as AdminLogRow[]);
      });
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <p className="px-1 text-xs text-muted">Every tick, verification decision, ban and song change made from this panel.</p>
      <div className="glass rounded-[28px] p-2">
        {needsSetup ? (
          <Empty>The activity log appears once the database update is applied.</Empty>
        ) : rows === null ? (
          <div className="skeleton m-2 h-40 rounded-2xl" />
        ) : rows.length === 0 ? (
          <Empty>No admin activity yet.</Empty>
        ) : rows.map((row) => {
          const { Icon, tone } = actionIcon(row.action);
          const who = typeof row.details?.who === 'string' ? row.details.who : null;
          const by = typeof row.details?.by === 'string' ? row.details.by : null;
          const extra = detailLine(row);
          return (
            <div key={row.id} className="flex items-start gap-3 rounded-2xl px-3 py-3 transition hover:bg-white/[0.04]">
              <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] ring-1 ring-white/10 ${tone}`}>
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {logLabel(row.action)}
                  {who && <span className="font-normal text-aura-cyan"> · @{who}</span>}
                </p>
                {extra && <p className="truncate text-xs text-soft">{extra}</p>}
                <p className="text-xs text-muted">
                  {by ? `by @${by}` : 'by an admin'} · {timeAgo(row.created_at)}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
