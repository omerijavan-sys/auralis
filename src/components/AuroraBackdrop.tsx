'use client';
import { useEffect } from 'react';
import { usePlayer } from './player/PlayerProvider';

/**
 * The living background: soft aurora light that drifts behind the glass and takes its
 * colours from whatever is playing.
 */
export function AuroraBackdrop() {
  const { colors } = usePlayer();
  useEffect(() => {
    const [a, b] = colors;
    const root = document.documentElement;
    root.style.setProperty('--c1', `${a[0]}, ${a[1]}, ${a[2]}`);
    root.style.setProperty('--c2', `${b[0]}, ${b[1]}, ${b[2]}`);
  }, [colors]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-ink">
      <div className="absolute -left-[15vw] -top-[20vh] h-[70vh] w-[70vh] rounded-full opacity-60 blur-[110px] transition-[background] duration-[2000ms] animate-drift1"
        style={{ background: 'radial-gradient(circle, rgba(var(--c1),.85), transparent 65%)' }} />
      <div className="absolute -right-[10vw] top-[10vh] h-[65vh] w-[65vh] rounded-full opacity-50 blur-[120px] transition-[background] duration-[2000ms] animate-drift2"
        style={{ background: 'radial-gradient(circle, rgba(var(--c2),.8), transparent 65%)' }} />
      <div className="absolute bottom-[-25vh] left-[25vw] h-[70vh] w-[70vh] rounded-full opacity-35 blur-[130px] animate-drift3"
        style={{ background: 'radial-gradient(circle, rgba(236,72,153,.7), transparent 65%)' }} />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,transparent_0%,rgba(4,3,10,.55)_70%)]" />
      {/* Fine grain so the glass has something to frost. */}
      <div className="absolute inset-0 opacity-[0.06] mix-blend-overlay"
        style={{ backgroundImage: "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")" }} />
    </div>
  );
}
