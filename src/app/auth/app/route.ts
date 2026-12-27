import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Google sign-in started in the Auralis Android app finishes in the phone's browser and lands here
 * (through auroraprime.co.ke/ai/auralis-auth/app). The code goes back to the app, which swaps it for a
 * session at /auth/callback with the key it kept when the sign-in started. Nothing is exchanged here.
 */
export function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code') ?? '';
  if (/^[A-Za-z0-9_-]{8,200}$/.test(code)) {
    return new NextResponse(null, { status: 302, headers: { Location: `auralis://auth?code=${code}`, 'Cache-Control': 'no-store' } });
  }
  const why = url.searchParams.get('error_description') ?? 'Sign-in failed';
  return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(why)}`, 'https://auralis.auroraprime.co.ke'));
}
