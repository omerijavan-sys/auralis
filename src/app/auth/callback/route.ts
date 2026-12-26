import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';
import { AUTH_RETURN_URL, BASE_PATH, SITE_URL } from '@/lib/env';

export const dynamic = 'force-dynamic';

const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/');
const RETURN_HOST = AUTH_RETURN_URL ? new URL(AUTH_RETURN_URL).host : '';

/** Google and email-link sign-ins land here and get a session cookie. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = SITE_URL ? new URL(SITE_URL).origin : url.origin;

  // Supabase only allows auroraprime.co.ke/ai/** back, so a proxied request can arrive on that host.
  // The PKCE verifier cookie lives on Auralis's own domain, so finish the exchange there instead.
  const host = (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? url.host).split(',')[0].trim();
  if (RETURN_HOST && host === RETURN_HOST && SITE_URL && host !== new URL(SITE_URL).host) {
    const canonical = new URL(`${BASE_PATH}/auth/callback`, origin);
    canonical.search = url.search;
    return NextResponse.redirect(canonical, 307);
  }

  const code = url.searchParams.get('code');
  const next = safeNext(url.searchParams.get('next'));
  const to = (path: string) => NextResponse.redirect(`${origin}${BASE_PATH}${path}`);
  if (code) {
    const { error } = await supabaseServer().auth.exchangeCodeForSession(code);
    if (!error) return to(next);
    return to(`/login?error=${encodeURIComponent(error.message)}`);
  }
  return to(`/login?error=${encodeURIComponent(url.searchParams.get('error_description') ?? 'Sign-in failed')}`);
}
