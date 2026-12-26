import clsx from 'clsx';

/** The Auralis mark: a glowing aura ring around a sound wave. */
export function Logo({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={clsx('shrink-0', className)} aria-hidden>
      <defs>
        <linearGradient id="al-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0abfc" />
          <stop offset=".45" stopColor="#a855f7" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
        <radialGradient id="al-c" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".95" />
          <stop offset=".5" stopColor="#c4b5fd" stopOpacity=".35" />
          <stop offset="1" stopColor="#a855f7" stopOpacity="0" />
        </radialGradient>
        <filter id="al-f" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="24" fill="none" stroke="url(#al-g)" strokeWidth="5" opacity=".55" filter="url(#al-f)" />
      <circle cx="32" cy="32" r="24" fill="none" stroke="url(#al-g)" strokeWidth="3.2" />
      <circle cx="32" cy="32" r="15" fill="url(#al-c)" />
      <path d="M20 32h3.5l2.5-7 4 15 3.5-19 3.5 16 2.5-5H44" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={clsx('flex items-center gap-2.5', className)}>
      <Logo size={30} />
      <span className="font-display text-[19px] font-bold tracking-[0.18em] text-aura">AURALIS</span>
    </span>
  );
}
