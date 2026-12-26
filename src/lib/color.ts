'use client';

/** A stable colour for anything, when the artwork can't be read. */
export function seedColor(seed: string): [number, number, number] {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  const hue = Math.abs(h) % 360;
  return hslToRgb(hue / 360, 0.75, 0.6);
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
}

const cache = new Map<string, [number, number, number][]>();

/**
 * The two most vivid colours in a cover, for the glow behind the player.
 * Needs the image server to allow CORS; falls back to a seeded colour.
 */
export function artworkColors(url: string | null | undefined, seed: string): Promise<[number, number, number][]> {
  const fallback = (): [number, number, number][] => {
    const a = seedColor(seed);
    const b = seedColor(seed + 'b');
    return [a, b];
  };
  if (!url || typeof window === 'undefined') return Promise.resolve(fallback());
  const hit = cache.get(url);
  if (hit) return Promise.resolve(hit);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    const done = (c: [number, number, number][]) => {
      cache.set(url, c);
      resolve(c);
    };
    img.onload = () => {
      try {
        const size = 24;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return done(fallback());
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;
        const buckets = new Map<string, { r: number; g: number; b: number; n: number; vivid: number }>();
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2];
          const max = Math.max(r, g, b), min = Math.min(r, g, b);
          const sat = max === 0 ? 0 : (max - min) / max;
          if (max < 40 || (sat < 0.2 && max > 220)) continue;
          const k = `${r >> 5}-${g >> 5}-${b >> 5}`;
          const e = buckets.get(k) ?? { r: 0, g: 0, b: 0, n: 0, vivid: 0 };
          e.r += r; e.g += g; e.b += b; e.n++; e.vivid += sat * (max / 255);
          buckets.set(k, e);
        }
        const ranked = [...buckets.values()].sort((a, b) => b.vivid - a.vivid);
        if (!ranked.length) return done(fallback());
        const toRgb = (e: (typeof ranked)[number]): [number, number, number] => [Math.round(e.r / e.n), Math.round(e.g / e.n), Math.round(e.b / e.n)];
        const first = toRgb(ranked[0]);
        const second = ranked.slice(1).map(toRgb).find((c) => Math.abs(c[0] - first[0]) + Math.abs(c[1] - first[1]) + Math.abs(c[2] - first[2]) > 90) ?? seedColor(seed);
        done([first, second]);
      } catch {
        done(fallback());
      }
    };
    img.onerror = () => done(fallback());
    img.src = url;
  });
}

export const rgb = (c: [number, number, number], a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
