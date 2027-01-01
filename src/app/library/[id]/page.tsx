'use client';
import { useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Image as ImageIcon, ImageOff, PanelTop, Pencil, Share2, Trash2 } from 'lucide-react';
import { deletePlaylist, editPlaylist, useLibrary } from '@/lib/library';
import { pictureData } from '@/lib/picture';
import { CollectionView } from '@/components/CollectionView';
import { PlaylistActions, shareLink } from '@/components/PlaylistActions';
import { NotFoundCard } from '@/components/ArtistView';
import { DotMenu, menuItem } from '@/components/Sheet';
import { usePlayer } from '@/components/player/PlayerProvider';
import { Mosaic } from '../LibraryView';

export default function LocalPlaylistPage({ params }: { params: { id: string } }) {
  const lib = useLibrary();
  const p = usePlayer();
  const router = useRouter();
  const pl = lib.playlists.find((x) => x.id === params.id);
  const file = useRef<HTMLInputElement>(null);
  const target = useRef<'photo' | 'banner'>('photo');
  if (!pl) return <NotFoundCard title="Playlist not found" text="It may have been deleted." />;

  const choose = (what: 'photo' | 'banner') => { target.current = what; file.current?.click(); };
  const picked = async (f?: File) => {
    if (!f) return;
    const what = target.current;
    try {
      editPlaylist(pl.id, { [what]: await pictureData(f, what === 'photo' ? [480, 480] : [1000, 360]) });
      p.notify(what === 'photo' ? 'Playlist photo set' : 'Banner set');
    } catch {
      p.notify('That picture could not be read');
    }
  };
  const rename = () => {
    const name = prompt('Rename playlist', pl.title)?.trim();
    if (name) editPlaylist(pl.id, { title: name.slice(0, 80) });
  };

  return (
    <>
      <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { void picked(e.target.files?.[0]); e.target.value = ''; }} />
      <CollectionView kicker={pl.from ? 'Saved playlist' : 'Your playlist'} title={pl.title} by={pl.from?.owner} seed={pl.id} tracks={pl.tracks} playlistId={pl.id} banner={pl.banner}
        cover={<button type="button" onClick={() => choose('photo')} aria-label="Change playlist photo" className="w-44 shrink-0 overflow-hidden rounded-[26px] shadow-[0_24px_60px_-10px_rgba(0,0,0,.8)] sm:w-56">
          <Mosaic tracks={pl.tracks} seed={pl.id} photo={pl.photo} className="rounded-[26px]" />
        </button>}
        actions={<>
          <PlaylistActions title={pl.title} tracks={pl.tracks} playlistId={pl.id} />
          <DotMenu title={pl.title} buttonClass="h-11 w-11">
            {(close) => {
              const then = (fn: () => void) => () => { close(); fn(); };
              return (
                <>
                  <button className={menuItem} onClick={then(rename)}><Pencil className="h-4 w-4" /> Rename</button>
                  <button className={menuItem} onClick={then(() => choose('photo'))}><ImageIcon className="h-4 w-4" /> Choose photo</button>
                  <button className={menuItem} onClick={then(() => choose('banner'))}><PanelTop className="h-4 w-4" /> Choose banner</button>
                  {(pl.photo || pl.banner) && <button className={menuItem} onClick={then(() => editPlaylist(pl.id, { photo: undefined, banner: undefined }))}><ImageOff className="h-4 w-4" /> Remove pictures</button>}
                  <button className={menuItem} onClick={then(() => { void shareLink(pl.title, pl.from ? `${window.location.origin}/playlist/${pl.from.id}` : window.location.origin, p.notify); })}><Share2 className="h-4 w-4" /> Share</button>
                  <button className={`${menuItem} !text-red-300`} onClick={then(() => { if (confirm(`Delete ${pl.title}?`)) { deletePlaylist(pl.id); router.push('/library?tab=playlists'); } })}><Trash2 className="h-4 w-4" /> Delete playlist</button>
                </>
              );
            }}
          </DotMenu>
        </>} />
    </>
  );
}
