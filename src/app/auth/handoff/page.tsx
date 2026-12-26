'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { Logo } from '@/components/Logo';

/**
 * Primegram -> Auralis single sign-on: Primegram opens /auralis/auth/handoff#access_token=...&refresh_token=...
 * Tokens in the #fragment never reach a server.
 */
export default function HandoffPage() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    (async () => {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const access_token = hash.get('access_token');
      const refresh_token = hash.get('refresh_token');
      history.replaceState(null, '', window.location.pathname);
      if (access_token && refresh_token) {
        const { error } = await supabaseBrowser().auth.setSession({ access_token, refresh_token });
        if (error) return setFailed(true);
      }
      router.replace('/');
      router.refresh();
    })();
  }, [router]);
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5">
      <Logo size={56} />
      {failed ? <p className="text-soft">That Primegram session has expired. <a className="underline" href="login">Sign in</a></p>
        : <p className="flex items-center gap-2 text-soft"><Loader2 className="h-4 w-4 animate-spin" /> Signing you in with Primegram…</p>}
    </div>
  );
}
