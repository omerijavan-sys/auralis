'use client';
import { useEffect } from 'react';
import { BASE_PATH } from '@/lib/env';

/** Lets Auralis open with no internet, so downloaded songs can be played. */
export function OfflineReady() {
  useEffect(() => {
    if (!('serviceWorker' in navigator) || process.env.NODE_ENV !== 'production') return;
    navigator.serviceWorker.register(`${BASE_PATH}/sw.js`).catch(() => undefined);
  }, []);
  return null;
}
