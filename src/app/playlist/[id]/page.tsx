import type { Metadata } from 'next';
import { playlist } from '@/lib/audius';
import { NotFoundCard } from '@/components/ArtistView';
import { CollectionView } from '@/components/CollectionView';
import { PlaylistActions } from '@/components/PlaylistActions';

export const revalidate = 600;

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const pl = await playlist(params.id).catch(() => null);
  return { title: pl?.title ?? 'Playlist' };
}

export default async function PlaylistPage({ params }: { params: { id: string } }) {
  const pl = await playlist(params.id).catch(() => null);
  if (!pl) return <NotFoundCard title="Playlist not found" text="It may have been removed." />;
  return <CollectionView kicker="Playlist" title={pl.title} by={pl.owner} artwork={pl.artwork} seed={pl.id} description={pl.description} tracks={pl.tracks ?? []}
    actions={<PlaylistActions title={pl.title} tracks={pl.tracks ?? []} from={{ id: pl.id, owner: pl.owner, artwork: pl.artwork }} />} />;
}
