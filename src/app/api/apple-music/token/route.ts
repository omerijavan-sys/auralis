import { createPrivateKey, sign } from 'node:crypto';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Apple Music developer token for MusicKit on the web (an ES256 JWT, signed with the MusicKit key from
 * the Apple Developer account). Set APPLE_TEAM_ID, APPLE_MUSIC_KEY_ID and APPLE_MUSIC_PRIVATE_KEY (the .p8
 * file's text) in the host's settings. Without them Apple Music stays switched off in Auralis.
 * The token only lets MusicKit run on Auralis's own address (origin claim); listeners still sign in with
 * their own Apple Music subscription to hear full songs.
 */
const ORIGINS = ['https://auralis.auroraprime.co.ke'];
const HOURS = 12;
let cached: { token: string; until: number } | null = null;

const b64url = (b: Buffer | string) => Buffer.from(b).toString('base64url');

function makeToken(): string | null {
  const team = process.env.APPLE_TEAM_ID;
  const kid = process.env.APPLE_MUSIC_KEY_ID;
  const pem = process.env.APPLE_MUSIC_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (!team || !kid || !pem) return null;
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.until > now + 600) return cached.token;
  const head = b64url(JSON.stringify({ alg: 'ES256', kid }));
  const body = b64url(JSON.stringify({ iss: team, iat: now, exp: now + HOURS * 3600, origin: ORIGINS }));
  const sig = sign('sha256', Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: 'ieee-p1363' });
  const token = `${head}.${body}.${b64url(sig)}`;
  cached = { token, until: now + HOURS * 3600 };
  return token;
}

export function GET() {
  let token: string | null = null;
  try { token = makeToken(); } catch { token = null; }
  if (!token) return NextResponse.json({ enabled: false }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  return NextResponse.json({ enabled: true, token }, { headers: { 'Cache-Control': 'private, max-age=3600' } });
}
