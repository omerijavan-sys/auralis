'use client';
import { hasSupabase, DEMO } from './env';
import { supabaseBrowser } from './supabase/client';
import { getLibrary, setLibrary, type LibraryState } from './library';

/**
 * Backs the on-device library up to the listener's Primegram account (one row in
 * auralis_libraries), so it follows them to a new phone. Newest copy wins.
 */
let timer: ReturnType<typeof setTimeout> | null = null;
let userId: string | null = null;

function merge(local: LibraryState, remote: LibraryState): LibraryState {
  const newer = remote.updatedAt > local.updatedAt ? remote : local;
  const older = newer === remote ? local : remote;
  const byKey = <T,>(a: T[], b: T[], k: (x: T) => string) => {
    const seen = new Set(a.map(k));
    return [...a, ...b.filter((x) => !seen.has(k(x)))];
  };
  return {
    ...newer,
    liked: newer.liked,
    playlists: byKey(newer.playlists, older.playlists, (p) => p.id),
    followed: newer.followed,
    history: [...newer.history, ...older.history.filter((h) => !newer.history.some((n) => n.at === h.at))]
      .sort((a, b) => b.at - a.at).slice(0, 800),
  };
}

export async function startCloudSync(uid: string) {
  if (DEMO || !hasSupabase()) return;
  userId = uid;
  const sb = supabaseBrowser();
  const { data, error } = await sb.from('auralis_libraries').select('data, updated_at').eq('user_id', uid).maybeSingle();
  if (error) return; // tables not there yet: stay on-device only
  const local = getLibrary();
  if (data?.data) {
    const merged = merge(local, data.data as LibraryState);
    setLibrary(merged, { silent: true });
  }
  schedulePush();
  window.addEventListener('auralis:library-changed', schedulePush);
}

export function stopCloudSync() {
  userId = null;
  window.removeEventListener('auralis:library-changed', schedulePush);
}

function schedulePush() {
  if (!userId) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(async () => {
    if (!userId) return;
    const lib = getLibrary();
    // Keep the backup small: the last 300 plays are enough for Your Aura.
    const data = { ...lib, history: lib.history.slice(0, 300) };
    await supabaseBrowser().from('auralis_libraries').upsert({ user_id: userId, data, updated_at: new Date().toISOString() });
  }, 2500);
}
