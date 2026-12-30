import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { supabaseServer } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { r2Configured, r2MissingEnv, signUpload } from '@/lib/r2';
import { AUDIO_TYPES, IMAGE_TYPES, MAX_AUDIO_BYTES, MAX_IMAGE_BYTES, UPLOAD_KINDS, type UploadKind } from '@/lib/upload-rules';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Signs a direct-to-R2 upload for an artist's song, cover or photo. */
export async function POST(req: Request) {
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  if (!r2Configured()) {
    console.error('R2 storage is not configured. Missing:', r2MissingEnv().join(', '));
    return NextResponse.json({ error: 'Media storage is not set up yet' }, { status: 503 });
  }

  // Primegram bans apply here too.
  const admin = supabaseAdmin();
  const banned = admin ? (await admin.rpc('connect_banned', { _uid: user.id })).data : false;
  if (banned === true) return NextResponse.json({ error: 'Your account is banned' }, { status: 403 });

  let body: { kind?: string; contentType?: string; size?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  }
  const kind = body.kind as UploadKind;
  const contentType = String(body.contentType ?? '').toLowerCase();
  const size = Number(body.size ?? 0);
  if (!UPLOAD_KINDS.includes(kind)) return NextResponse.json({ error: 'Unknown upload kind' }, { status: 400 });

  const ext = kind === 'audio' ? AUDIO_TYPES[contentType] : IMAGE_TYPES[contentType];
  if (!ext) return NextResponse.json({ error: kind === 'audio' ? 'Use MP3, M4A, AAC, WAV, OGG or FLAC' : 'Use JPG, PNG or WebP' }, { status: 415 });
  if (!Number.isFinite(size) || size <= 0) return NextResponse.json({ error: 'Empty file' }, { status: 400 });
  if (size > (kind === 'audio' ? MAX_AUDIO_BYTES : MAX_IMAGE_BYTES)) return NextResponse.json({ error: 'File too large' }, { status: 413 });

  const { data: suspension } = await supabase.from('auralis_suspensions').select('user_id').eq('user_id', user.id).maybeSingle();
  if (suspension) return NextResponse.json({ error: 'Your artist account is suspended' }, { status: 403 });

  // Songs need an artist page first.
  if (kind === 'audio') {
    const { data: artist } = await supabase.from('auralis_artists').select('user_id').eq('user_id', user.id).maybeSingle();
    if (!artist) return NextResponse.json({ error: 'Make your artist profile first' }, { status: 403 });
  }

  const key = `auralis/${user.id}/${kind}/${Date.now()}-${randomUUID()}.${ext}`;
  try {
    return NextResponse.json(await signUpload(key, contentType));
  } catch (e) {
    console.error('R2 sign failed', e);
    return NextResponse.json({ error: 'Could not start the upload' }, { status: 500 });
  }
}
