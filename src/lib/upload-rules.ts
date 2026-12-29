export type UploadKind = 'audio' | 'cover' | 'avatar' | 'banner' | 'proof';
export const UPLOAD_KINDS: UploadKind[] = ['audio', 'cover', 'avatar', 'banner', 'proof'];

export const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif',
};
export const AUDIO_TYPES: Record<string, string> = {
  'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac',
  'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/wave': 'wav', 'audio/ogg': 'ogg', 'audio/flac': 'flac', 'audio/x-flac': 'flac',
};
const AUDIO_BY_EXT: Record<string, string> = {
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', flac: 'audio/flac',
};
const IMAGE_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif',
};

/**
 * Browsers often leave `File.type` empty for picks from a file manager, which used to
 * reach the server as "application/octet-stream" and fail as an unsupported type.
 */
export function guessContentType(file: { name?: string; type?: string }, kind: UploadKind): string {
  const type = (file.type ?? '').toLowerCase();
  if (type) return type;
  const ext = (file.name ?? '').split('.').pop()?.toLowerCase() ?? '';
  return (kind === 'audio' ? AUDIO_BY_EXT : IMAGE_BY_EXT)[ext] ?? '';
}

/** Sent by the browser as a signed header on the direct-to-R2 upload so songs cache at the edge. */
export const UPLOAD_CACHE_CONTROL = 'public, max-age=31536000, immutable';

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_AUDIO_BYTES = 80 * 1024 * 1024; // 80 MB (a 6-minute WAV fits)
