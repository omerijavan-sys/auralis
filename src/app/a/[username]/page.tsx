'use client';
import { useEffect, useState } from 'react';
import { originalArtist, type OriginalArtist } from '@/lib/originals';
import type { Track } from '@/lib/types';
import { ArtistView, NotFoundCard } from '@/components/ArtistView';
import { RowsSkeleton } from '@/components/Tracks';

/** An Auralis Original artist (a Primegram account with an artist profile). */
export default function OriginalArtistPage({ params }: { params: { username: string } }) {
  const [data, setData] = useState<{ artist: OriginalArtist; tracks: Track[] } | null | undefined>(undefined);
  useEffect(() => {
    originalArtist(decodeURIComponent(params.username)).then(setData).catch(() => setData(null));
  }, [params.username]);
  if (data === undefined) return <div className="pt-4"><div className="skeleton h-72 w-full rounded-[32px]" /><div className="mt-8"><RowsSkeleton /></div></div>;
  if (!data) return <NotFoundCard title="Artist not found" text="This Auralis artist page doesn't exist yet." />;
  return <ArtistView artist={data.artist} tracks={data.tracks} />;
}
