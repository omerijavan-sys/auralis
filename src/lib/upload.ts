'use client';
import { BASE_PATH } from './env';
import type { UploadKind } from './upload-rules';

/** Uploads a file straight to R2 with progress. Returns its public URL. */
export async function uploadFile(file: File | Blob, kind: UploadKind, onProgress?: (pct: number) => void): Promise<string> {
  const contentType = file.type || 'application/octet-stream';
  const res = await fetch(`${BASE_PATH}/api/upload`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind, contentType, size: file.size }),
  });
  const json = (await res.json().catch(() => ({}))) as { uploadUrl?: string; publicUrl?: string; error?: string };
  if (!res.ok || !json.uploadUrl || !json.publicUrl) throw new Error(json.error ?? 'Upload failed');
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', json.uploadUrl!);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error('Upload failed. Check your connection.'));
    xhr.send(file);
  });
  return json.publicUrl;
}

/** Square JPEG cover, at most 1200 px, so covers load fast everywhere. */
export async function squareCover(file: File, max = 1200): Promise<Blob> {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const out = Math.min(max, side);
  const c = document.createElement('canvas');
  c.width = out; c.height = out;
  c.getContext('2d')!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, out, out);
  return new Promise((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error('Could not read that image'))), 'image/jpeg', 0.88));
}

export function audioDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const a = document.createElement('audio');
    a.preload = 'metadata';
    a.onloadedmetadata = () => {
      URL.revokeObjectURL(a.src);
      Number.isFinite(a.duration) ? resolve(Math.round(a.duration)) : reject(new Error('Could not read the song length'));
    };
    a.onerror = () => reject(new Error('That file does not play. Try an MP3.'));
    a.src = URL.createObjectURL(file);
  });
}
