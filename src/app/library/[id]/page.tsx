'use client';
import { useRouter } from 'next/navigation';
import { Pencil, Trash2 } from 'lucide-react';
import { deletePlaylist, setLibrary, getLibrary, useLibrary } from '@/lib/library';
import { CollectionView } from '@/components/CollectionView';
import { PlaylistActions } from '@/components/PlaylistActions';
import { NotFoundCard } from '@/components/ArtistView';
import { Mosaic } from '../LibraryView';

export default function LocalPlaylistPage({ params }: { params: { id: string } }) {
  const lib = useLibrary();
  const router = useRouter();
  const pl = lib.playlists.find((x) => x.id === params.id);
  if (!pl) return <NotFoundCard title="Playlist not found" text="It may have been deleted." />;
  const rename = () => {
    const name = prompt('Rename playlist', pl.title);
    if (!name) return;
    const s = getLibrary();
    setLibrary({ ...s, updatedAt: Date.now(), playlists: s.playlists.map((x) => (x.id === pl.id ? { ...x, title: name } : x)) });
  };
  return (
    <CollectionView kicker={pl.from ? 'Saved playlist' : 'Your playlist'} title={pl.title} by={pl.from?.owner} seed={pl.id} tracks={pl.tracks} playlistId={pl.id}
      cover={<div className="w-44 shadow-[0_24px_60px_-10px_rgba(0,0,0,.8)] sm:w-56"><Mosaic tracks={pl.tracks} seed={pl.id} className="rounded-[26px]" /></div>}
      actions={<>
        <PlaylistActions title={pl.title} tracks={pl.tracks} />
        <button className="btn-glass" onClick={rename}><Pencil className="h-4 w-4" /> Rename</button>
        <button className="btn-glass text-red-300" onClick={() => { if (confirm(`Delete ${pl.title}?`)) { deletePlaylist(pl.id); router.push('/library?tab=playlists'); } }}><Trash2 className="h-4 w-4" /> Delete</button>
      </>} />
  );
}
