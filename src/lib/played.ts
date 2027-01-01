/** What has already played on this device, so the DJ, stations and autoplay bring something new. */
const KEY = 'auralis.played.v1';

function read(): string[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]; } catch { return []; }
}

export function rememberPlayed(key: string) {
  if (typeof localStorage === 'undefined') return;
  try { localStorage.setItem(KEY, JSON.stringify([key, ...read().filter((k) => k !== key)].slice(0, 400))); } catch { /* full */ }
}

/** The last n songs played. */
export function playedRecently(n: number): Set<string> {
  return new Set(typeof localStorage === 'undefined' || !n ? [] : read().slice(0, n));
}
