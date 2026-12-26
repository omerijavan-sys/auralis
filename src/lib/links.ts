import type { Track } from './types';

export const artistHref = (t: Pick<Track, 'source' | 'artistHandle'>) =>
  t.source === 'auralis' ? `/a/${encodeURIComponent(t.artistHandle)}` : `/artist/${encodeURIComponent(t.artistHandle)}`;
