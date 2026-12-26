import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';
import { BASE_PATH } from '@/lib/env';

export const dynamic = 'force-dynamic';

const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/');

/** Google and email-link sign-ins land here and get a session cookie. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const next = safeNext(url.searchParams.get('next'));
  const to = (path: string) => NextResponse.redirect(`${url.origin}${BASE_PATH}${path}`);
  if (code) {
    const { error } = await supabaseServer().auth.exchangeCodeForSession(code);
    if (!error) return to(next);
    return to(`/login?error=${encodeURIComponent(error.message)}`);
  }
  return to(`/login?error=${encodeURIComponent(url.searchParams.get('error_description') ?? 'Sign-in failed')}`);
}
