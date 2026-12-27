'use client';
import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { Loader2, Mail } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { Logo } from '@/components/Logo';
import { AUTH_RETURN_URL, BASE_PATH } from '@/lib/env';
import { androidPlayer, APP_SIGN_IN_RETURN } from '@/lib/android';

type Mode = 'signin' | 'signup' | 'link';

function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'google' | 'email' | null>(null);
  const [error, setError] = useState<string | null>(params.get('error'));
  const [notice, setNotice] = useState<string | null>(null);

  const callback = () =>
    AUTH_RETURN_URL
      ? `${AUTH_RETURN_URL}/callback?next=${encodeURIComponent(next)}`
      : `${window.location.origin}${BASE_PATH}/auth/callback?next=${encodeURIComponent(next)}`;

  async function google() {
    setBusy('google');
    setError(null);
    const supabase = supabaseBrowser();
    const app = androidPlayer();
    if (app) {
      // Google won't sign in inside an app: finish in the phone's browser, which sends the app back here signed in.
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google', options: { redirectTo: APP_SIGN_IN_RETURN, skipBrowserRedirect: true },
      });
      if (error || !data?.url) { setError(error?.message ?? 'Google sign-in could not start'); setBusy(null); return; }
      app.signIn(data.url);
      setNotice('Finish with Google in your browser. Auralis opens again, signed in.');
      setBusy(null);
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callback() } });
    if (error) {
      setError(error.message);
      setBusy(null);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy('email');
    setError(null);
    setNotice(null);
    const supabase = supabaseBrowser();
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace(next);
        router.refresh();
        return;
      }
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: callback() } });
        if (error) throw error;
        if (data.session) {
          router.replace(next);
          router.refresh();
          return;
        }
        setNotice('Check your email to confirm your account, then come back here.');
      } else {
        const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: callback(), shouldCreateUser: false } });
        if (error) throw error;
        setNotice('We sent a sign-in link to your email.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="relative flex min-h-[80vh] items-center justify-center px-1 py-10">
            <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="glass relative w-full max-w-sm rounded-[32px] p-7"
      >
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo size={64} />
          <h1 className="h-display mt-6 text-3xl">Welcome to Auralis</h1>
          <p className="mt-2 text-sm text-soft">One account for Primegram X, XORA and Auralis.</p>
        </div>

        <button onClick={google} disabled={!!busy} className="btn-light w-full py-3 text-[15px]">
          {busy === 'google' ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
          Continue with Google
        </button>

        <div className="my-5 flex items-center gap-3 text-xs text-muted">
          <span className="h-px flex-1 bg-white/10" /> or with email <span className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={submit} className="space-y-3">
          <input className="input" type="email" required autoComplete="email" placeholder="Email or Gmail address"
            value={email} onChange={(e) => setEmail(e.target.value)} />
          {mode !== 'link' && (
            <input className="input" type="password" required minLength={6}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} placeholder="Password"
              value={password} onChange={(e) => setPassword(e.target.value)} />
          )}
          {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}
          {notice && <p className="rounded-xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-400">{notice}</p>}
          <button type="submit" disabled={!!busy} className="btn-aura w-full py-3 text-[15px]">
            {busy === 'email' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
            {mode === 'signin' ? 'Log in' : mode === 'signup' ? 'Create account' : 'Email me a sign-in link'}
          </button>
        </form>

        <div className="mt-5 flex flex-col items-center gap-2 text-sm text-soft">
          {mode !== 'signin' && <button className="hover:text-white" onClick={() => setMode('signin')}>Log in with password</button>}
          {mode !== 'signup' && <button className="hover:text-white" onClick={() => setMode('signup')}>New here? Create an account</button>}
          {mode !== 'link' && <button className="hover:text-white" onClick={() => setMode('link')}>Forgot password? Get a sign-in link</button>}
        </div>
        <p className="mt-8 text-center text-xs text-muted">
          Listening is free without an account. Sign in to keep your library, tip artists and upload your music.
        </p>
      </motion.div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z" />
    </svg>
  );
}
