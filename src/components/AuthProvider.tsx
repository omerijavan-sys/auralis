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
}

interface AuthState {
  me: Me | null;
  loading: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState>({ me: null, loading: true, refresh: async () => undefined, signOut: async () => undefined });
export const useAuth = () => useContext(Ctx);

const DEMO_ME: Me = { id: 'demo', email: null, username: 'javaprime', name: 'Java Prime', avatar: null, artist: { stage_name: 'MR. AURA', username: 'javaprime', verified: true } };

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
    const [{ data: p }, { data: a }] = await Promise.all([
      sb.from('profiles').select('username, display_name, avatar_url').eq('user_id', user.id).maybeSingle(),
      sb.from('auralis_artists').select('stage_name, username, verified').eq('user_id', user.id).maybeSingle(),
    ]);
    setMe({
      id: user.id,
      email: user.email ?? null,
      username: p?.username ?? null,
      name: p?.display_name ?? (user.user_metadata?.full_name as string | undefined) ?? user.email?.split('@')[0] ?? 'Listener',
      avatar: p?.avatar_url ?? (user.user_metadata?.avatar_url as string | undefined) ?? null,
      artist: a ?? null,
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
