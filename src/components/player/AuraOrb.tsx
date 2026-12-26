'use client';
import { useEffect, useRef } from 'react';
import { usePlayer } from './PlayerProvider';

/**
 * The Aura: a ring of light that breathes with the music. It reads the real frequency
 * data when it can, and moves gently on its own when it can't.
 */
export function AuraOrb({ size = 360, inner = 0.62, className }: { size?: number; inner?: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const p = usePlayer();
  const live = useRef(p);
  live.current = p;

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = size * dpr;
    c.height = size * dpr;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    const bins = 96;
    const smooth = new Float32Array(bins);
    let freq: Uint8Array<ArrayBuffer> | null = null;
    let raf = 0;
    let t0 = performance.now();

    const draw = () => {
      const st = live.current;
      const an = st.getAnalyser();
      const [a, b] = st.colors;
      const now = performance.now();
      const t = (now - t0) / 1000;
      if (an && (!freq || freq.length !== an.frequencyBinCount)) freq = new Uint8Array(an.frequencyBinCount);
      if (an && freq) an.getByteFrequencyData(freq);

      let bass = 0;
      for (let i = 0; i < bins; i++) {
        let v: number;
        if (an && freq && st.playing) {
          // Log-ish spread so bass doesn't hog the ring.
          const idx = Math.floor(Math.pow(i / bins, 1.7) * (freq.length * 0.55));
          v = freq[idx] / 255;
        } else {
          const energy = st.playing ? 0.45 : 0.12;
          v = energy * (0.5 + 0.5 * Math.sin(t * 2.1 + i * 0.35)) * (0.6 + 0.4 * Math.sin(t * 0.7 + i * 0.11));
        }
        smooth[i] += (v - smooth[i]) * 0.28;
        if (i < 10) bass += smooth[i];
      }
      bass /= 10;

      const cx = size / 2;
      const cy = size / 2;
      const r0 = (size / 2) * inner;
      ctx.clearRect(0, 0, size, size);

      // Soft breathing halo.
      const halo = ctx.createRadialGradient(cx, cy, r0 * 0.8, cx, cy, size / 2);
      halo.addColorStop(0, `rgba(${a[0]},${a[1]},${a[2]},${0.25 + bass * 0.45})`);
      halo.addColorStop(0.55, `rgba(${b[0]},${b[1]},${b[2]},${0.08 + bass * 0.18})`);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
      ctx.fill();

      // Radial light bars, mirrored for symmetry, slowly rotating.
      const rot = t * 0.08;
      ctx.lineCap = 'round';
      for (let k = 0; k < 2; k++) {
        for (let i = 0; i < bins; i++) {
          const v = smooth[i];
          const ang = rot + (k === 0 ? 1 : -1) * (i / bins) * Math.PI - Math.PI / 2;
          const len = 4 + v * (size / 2 - r0) * 0.9;
          const x1 = cx + Math.cos(ang) * (r0 + 4);
          const y1 = cy + Math.sin(ang) * (r0 + 4);
          const x2 = cx + Math.cos(ang) * (r0 + 4 + len);
          const y2 = cy + Math.sin(ang) * (r0 + 4 + len);
          const mix = i / bins;
          const cr = Math.round(a[0] * (1 - mix) + b[0] * mix);
          const cg = Math.round(a[1] * (1 - mix) + b[1] * mix);
          const cb = Math.round(a[2] * (1 - mix) + b[2] * mix);
          ctx.strokeStyle = `rgba(${cr},${cg},${cb},${0.35 + v * 0.65})`;
          ctx.lineWidth = Math.max(1.5, (Math.PI * 2 * r0) / (bins * 2) * 0.55);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }

      // Thin bright ring that swells on the kick.
      ctx.strokeStyle = `rgba(255,255,255,${0.25 + bass * 0.55})`;
      ctx.lineWidth = 1.5;
      ctx.shadowColor = `rgba(${a[0]},${a[1]},${a[2]},0.9)`;
      ctx.shadowBlur = 18 + bass * 30;
      ctx.beginPath();
      ctx.arc(cx, cy, r0 + 2 + bass * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    const onVis = () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else {
        t0 = performance.now() - 1000;
        raf = requestAnimationFrame(draw);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [size, inner]);

  return <canvas ref={canvas} style={{ width: size, height: size }} className={className} aria-hidden />;
}
