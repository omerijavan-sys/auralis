import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';
import { AUTH_RETURN_URL, BASE_PATH } from '@/lib/env';

export const dynamic = 'force-dynamic';

const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/');
const RETURN_HOST = AUTH_RETURN_URL ? new URL(AUTH_RETURN_URL).host : '';
/** Auralis's own address. Google returns through auroraprime.co.ke/ai/auralis-auth, which forwards here. */
const HOME = 'https://auralis.auroraprime.co.ke';

/** Google and email-link sign-ins land here and get a session cookie. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const host = (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? url.host).split(',')[0].trim();

  // If the main site ever proxies this route instead of redirecting, the PKCE verifier cookie is on
  // Auralis's own domain, so finish the exchange there.
  if (RETURN_HOST && host === RETURN_HOST) {
    const canonical = new URL(`${BASE_PATH}/auth/callback`, HOME);
    canonical.search = url.search;
    return NextResponse.redirect(canonical, 307);
  }

  // Send people back to the address they signed in on (the cookie was just set there).
  const proto = request.headers.get('x-forwarded-proto') ?? url.protocol.replace(':', '');
  const origin = `${proto}://${host}`;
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
