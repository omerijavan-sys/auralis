'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { DEMO, hasSupabase } from '@/lib/env';
import { startCloudSync, stopCloudSync } from '@/lib/cloud';

export interface Me {
  id: string;
  email: string | null;
  username: string | null;
  name: string;
  avatar: string | null;
  artist: { stage_name: string; username: string | null; verified: boolean } | null;
  /** Primegram staff role, for the Auralis admin panel. Server checks it again on every action. */
  admin: 'admin' | 'minor' | null;
}

async function adminLevel(userId: string): Promise<Me['admin']> {
  const sb = supabaseBrowser();
  try {
    const { data, error } = await sb.rpc('auralis_admin_me');
    if (!error) {
      const level = (data as { level?: string } | null)?.level;
      return level === 'admin' || level === 'minor' ? level : null;
    }
    // Database update not applied yet: fall back to Primegram's own role helpers.
    const [{ data: full }, { data: minor }] = await Promise.all([
      sb.rpc('auralis_is_admin', { _uid: userId }),
      sb.rpc('is_minor_admin', { _uid: userId }),
    ]);
    if (full === true) return 'admin';
    if (minor === true) return 'minor';
    return null;
  } catch {
    return null;
  }
}

interface AuthState {
  me: Me | null;
  loading: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState>({ me: null, loading: true, refresh: async () => undefined, signOut: async () => undefined });
export const useAuth = () => useContext(Ctx);

const DEMO_ME: Me = {
  id: 'demo', email: null, username: 'javaprime', name: 'Java Prime', avatar: null,
  artist: { stage_name: 'MR. AURA', username: 'javaprime', verified: false }, admin: 'admin',
};

/** Primegram account: the same sign-in as Primegram X, XORA and PIXEL. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(DEMO ? DEMO_ME : null);
  const [loading, setLoading] = useState(!DEMO);

  async function refresh() {
    if (DEMO || !hasSupabase()) {
      setLoading(false);
      return;
    }
    const sb = supabaseBrowser();
    const { data: { user } } = await sb.auth.getUser();
    if (!user) {
      setMe(null);
      setLoading(false);
      stopCloudSync();
      return;
    }
    const [{ data: p }, { data: a }, admin] = await Promise.all([
      sb.from('profiles').select('username, display_name, avatar_url').eq('user_id', user.id).maybeSingle(),
      sb.from('auralis_artists').select('stage_name, username, verified').eq('user_id', user.id).maybeSingle(),
      adminLevel(user.id),
    ]);
    setMe({
      id: user.id,
      email: user.email ?? null,
      username: p?.username ?? null,
      name: p?.display_name ?? (user.user_metadata?.full_name as string | undefined) ?? user.email?.split('@')[0] ?? 'Listener',
      avatar: p?.avatar_url ?? (user.user_metadata?.avatar_url as string | undefined) ?? null,
      artist: a ? { stage_name: a.stage_name, username: a.username, verified: Boolean(a.verified) } : null,
      admin,
    });
    setLoading(false);
    startCloudSync(user.id);
  }

  useEffect(() => {
    refresh();
    if (DEMO || !hasSupabase()) return;
    const { data } = supabaseBrowser().auth.onAuthStateChange((e) => {
      if (e === 'SIGNED_IN' || e === 'SIGNED_OUT') refresh();
    });
    return () => data.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function signOut() {
    stopCloudSync();
    await supabaseBrowser().auth.signOut();
    setMe(null);
  }

  return <Ctx.Provider value={{ me, loading, refresh, signOut }}>{children}</Ctx.Provider>;
}
