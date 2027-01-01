'use client';
import { useSyncExternalStore } from 'react';
import type { Track } from './types';
import { streamUrl } from './audius';
import { fetchLyrics, type Lyrics } from './lyrics';

/**
 * In-app downloads: the song is kept inside Auralis (IndexedDB) so it plays with no internet.
 * Nothing is saved to the phone's files, and it is removed with the app's data.
 */
export interface Download { key: string; track: Track; size: number; at: number; lyrics?: Lyrics | null }
interface Row extends Download { blob: Blob }

const DB = 'auralis-downloads';
const STORE = 'songs';
export interface DownloadsState { items: Download[]; busy: Record<string, number> } // busy: key → 0..1 (or -1: unknown)
const EMPTY: DownloadsState = { items: [], busy: {} };

let state = EMPTY;
let started = false;
const listeners = new Set<() => void>();
const set = (next: Partial<DownloadsState>) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };

function db(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'key' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise<T>((ok, no) => {
    const tx = d.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => { d.close(); ok(req.result); };
    tx.onerror = tx.onabort = () => { d.close(); no(tx.error); };
  });
}

const meta = ({ blob: _blob, ...m }: Row): Download => m;

async function reload() {
  try {
    const rows = await run<Row[]>('readonly', (s) => s.getAll() as IDBRequest<Row[]>);
    set({ items: rows.map(meta).sort((a, b) => b.at - a.at) });
  } catch {
    /* private window: no downloads */
  }
}
function start() {
  if (started || typeof indexedDB === 'undefined') return;
  started = true;
  reload();
}

export function useDownloads(): DownloadsState {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); start(); return () => listeners.delete(cb); },
    () => state,
    () => EMPTY,
  );
}

export async function downloadedRow(key: string): Promise<Row | null> {
  if (typeof indexedDB === 'undefined') return null;
  try { return (await run<Row | undefined>('readonly', (s) => s.get(key) as IDBRequest<Row | undefined>)) ?? null; } catch { return null; }
}

const progress = (key: string, v: number | null) => {
  const busy = { ...state.busy };
  if (v === null) delete busy[key]; else busy[key] = v;
  set({ busy });
};

/** Saves a song inside the app. Throws with a message that can be shown. */
export async function download(track: Track): Promise<void> {
  start();
  if (track.key in state.busy) return;
  progress(track.key, -1);
  try {
    const url = track.streamUrl || (await streamUrl(track.id));
    const res = await fetch(url).catch(() => null);
    if (!res || !res.ok) throw new Error("This song can't be downloaded right now.");
    const total = Number(res.headers.get('content-length')) || 0;
    let blob: Blob;
    if (res.body && total) {
      const reader = res.body.getReader();
      const parts: Uint8Array[] = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        got += value.length;
        progress(track.key, Math.min(1, got / total));
      }
      if (got < total) throw new Error('The download was cut off. Try again.');
      blob = new Blob(parts as BlobPart[], { type: res.headers.get('content-type') || 'audio/mpeg' });
    } else {
      blob = await res.blob();
    }
    if (blob.size < 20_000) throw new Error("This song can't be downloaded right now.");
    const lyrics = await fetchLyrics(track).catch(() => null);
    navigator.storage?.persist?.().catch(() => undefined);
    const row: Row = { key: track.key, track, size: blob.size, at: Date.now(), lyrics, blob };
    await run('readwrite', (s) => s.put(row)).catch(() => { throw new Error('Not enough space on this device.'); });
    // keep the cover for offline (the service worker caches images it sees)
    for (const src of [track.artwork, track.artworkLarge]) if (src) fetch(src, { mode: 'no-cors' }).catch(() => undefined);
    await reload();
  } finally {
    progress(track.key, null);
  }
}

export async function removeDownload(key: string) {
  await run('readwrite', (s) => s.delete(key));
  await reload();
}
