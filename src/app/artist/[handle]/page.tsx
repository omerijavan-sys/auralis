import type { Metadata } from 'next';
import { artistByHandle } from '@/lib/audius';
import { ArtistView, NotFoundCard } from '@/components/ArtistView';

export const revalidate = 600;

export async function generateMetadata({ params }: { params: { handle: string } }): Promise<Metadata> {
  const data = await artistByHandle(decodeURIComponent(params.handle)).catch(() => null);
  return { title: data?.artist.name ?? 'Artist' };
}

export default async function ArtistPage({ params }: { params: { handle: string } }) {
  const data = await artistByHandle(decodeURIComponent(params.handle)).catch(() => null);
  if (!data) return <NotFoundCard title="Artist not found" text="We couldn't find that artist. Try searching for them." />;
  return <ArtistView artist={data.artist} tracks={data.tracks} />;
}
