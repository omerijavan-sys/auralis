import { notFound } from 'next/navigation';
import { DEMO } from '@/lib/env';
import { demoTracks } from '@/lib/demo';
import { PlayerProvider } from '@/components/player/PlayerProvider';
import { NowPlayingSheet } from '@/components/player/NowPlaying';

/** Design preview of the full-screen player. Exists only in demo builds. */
export default function PreviewNow() {
  if (!DEMO) notFound();
  return (
    <PlayerProvider seed={demoTracks(12, 'now')} seedView="now">
      <NowPlayingSheet preview />
    </PlayerProvider>
  );
}
