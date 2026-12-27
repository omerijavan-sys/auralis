import type { MouseEvent } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

/**
 * Prime Pay, Aurora Empire's wallet, lives at https://primepay.auroraprime.co.ke. It is a separate
 * site from Auralis, so these links hand the Auralis session over (in the #fragment, which never
 * reaches a server), the same way Primegram X and PIXEL open it signed in.
 */
const DEFAULT_PRIME_PAY = 'https://primepay.auroraprime.co.ke';
const raw = (process.env.NEXT_PUBLIC_PRIME_PAY_URL ?? '').replace(/\/$/, '');
// A relative value (the old "/primepay") only worked while Auralis lived on auroraprime.co.ke itself.
export const PRIME_PAY_URL = raw.startsWith('https://') ? raw : DEFAULT_PRIME_PAY;

export const walletUrl = () => `${PRIME_PAY_URL}/`;

/** Tip an artist: Prime Pay's tip screen, which comes back here afterwards. */
export function tipUrl(username: string, trackId?: string): string {
  const back = typeof window !== 'undefined' ? window.location.href : '';
  const q = new URLSearchParams({ app: 'auralis' });
  if (trackId) q.set('track', trackId);
  if (back) q.set('back', back);
  return `${PRIME_PAY_URL}/tip/${encodeURIComponent(username)}?${q.toString()}`;
}

/** onClick for a Prime Pay link: opens it signed in as the same account when someone is signed in here. */
export function openPrimePay(e: MouseEvent<HTMLAnchorElement>) {
  const href = e.currentTarget.href;
  if (!href.startsWith(PRIME_PAY_URL) || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  void (async () => {
    const { data } = await supabaseBrowser().auth.getSession();
    const s = data.session;
    if (!s) { window.location.href = href; return; }
    const u = new URL(href);
    const to = `${u.pathname}${u.search}`;
    const hash = new URLSearchParams({ access_token: s.access_token, refresh_token: s.refresh_token });
    window.location.href = `${PRIME_PAY_URL}/auth/handoff?to=${encodeURIComponent(to)}#${hash.toString()}`;
  })();
}
