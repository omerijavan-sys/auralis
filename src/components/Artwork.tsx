'use client';
import { useState } from 'react';
import clsx from 'clsx';
import { demoArt } from '@/lib/demo';

export function Artwork({ src, seed, alt = '', className, rounded = 'rounded-2xl' }: { src?: string | null; seed: string; alt?: string; className?: string; rounded?: string }) {
  const [failed, setFailed] = useState(false);
  const url = !src || failed ? demoArt(seed) : src;
  return (
    <img
      src={url}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={clsx('aspect-square bg-white/5 object-cover', rounded, className)}
    />
  );
}

/** Three little bars that dance while a row is playing. */
export function PlayingBars({ paused, className }: { paused?: boolean; className?: string }) {
  return (
    <span className={clsx('flex h-3.5 items-end gap-[2px]', className)} aria-label="Playing">
      {[0, 0.25, 0.5].map((d) => (
        <span key={d} className="w-[3px] origin-bottom rounded-full bg-aura-cyan animate-eq"
          style={{ height: '100%', animationDelay: `${d}s`, animationPlayState: paused ? 'paused' : 'running' }} />
      ))}
    </span>
  );
}
