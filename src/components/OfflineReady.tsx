'use client';
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { BASE_PATH } from '@/lib/env';

/** Lets Auralis open with no internet, and goes to the downloads when it opens that way. */
export function OfflineReady() {
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (!('serviceWorker' in navigator) || process.env.NODE_ENV !== 'production') return;
    navigator.serviceWorker.register(`${BASE_PATH}/sw.js`).catch(() => undefined);
    const timer = setTimeout(() => {
      navigator.serviceWorker.ready.then((reg) => {
        const files = performance.getEntriesByType('resource').map((r) => r.name).filter((n) => n.includes('/_next/static/'));
        reg.active?.postMessage({ type: 'keep', files });
      }).catch(() => undefined);
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!navigator.onLine && path === '/') router.replace('/library?tab=downloads');
    // only when the app opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
