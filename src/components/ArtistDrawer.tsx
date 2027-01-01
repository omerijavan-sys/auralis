'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { AnimatePresence, motion } from 'framer-motion';
import { BadgeCheck, Gift, Loader2, MapPin, UserCheck, UserPlus, X } from 'lucide-react';
import type { Artist, Track } from '@/lib/types';
import { artistByHandle } from '@/lib/audius';
import { originalArtist } from '@/lib/originals';
import { fmtCount } from '@/lib/format';
import { artistHref } from '@/lib/links';
import { toggleFollow, useLibrary } from '@/lib/library';
import { openPrimePay, tipUrl } from '@/lib/primepay';
import { usePlayer } from './player/PlayerProvider';
import { LyricsView } from './player/Lyrics';
import { Artwork } from './Artwork';
import { TrackRow } from './Tracks';

/** Slides in from the right: who is singing, and the words. */
export function ArtistDrawer() {
  const p = usePlayer();
  const lib = useLibrary();
  const t = p.current;
  const [data, setData] = useState<{ id: string; artist: Artist; tracks: Track[] } | null>(null);
  const [missing, setMissing] = useState(false);
  const id = t ? `${t.source}:${t.artistHandle}` : '';
  const open = !!p.panel && !!t;

  useEffect(() => {
    if (!open || !t || data?.id === id) return;
    let on = true;
    setMissing(false);
    (t.source === 'auralis' ? originalArtist(t.artistHandle) : artistByHandle(t.artistHandle))
      .then((d) => { if (!on) return; if (d) setData({ id, ...d }); else setMissing(true); })
      .catch(() => on && setMissing(true));
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, id]);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && p.setPanel(null);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open, p]);

  const a = data?.id === id ? data.artist : null;
  const following = !!a && lib.followed.some((f) => f.handle === a.handle && f.source === a.source);
  const tab = (v: 'artist' | 'lyrics', label: string) => (
    <button onClick={() => p.setPanel(v)} className={clsx('rounded-full px-4 py-1.5 text-sm font-semibold transition', p.panel === v ? 'bg-white text-black' : 'text-soft hover:text-white')}>{label}</button>
  );

  return (
    <AnimatePresence>
      {open && t && (
        <motion.div key="drawer" className="fixed inset-0 z-[70]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button className="absolute inset-0 bg-black/55" aria-label="Close" onClick={() => p.setPanel(null)} />
          <motion.aside initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 32, stiffness: 300 }}
            className="glass-strong !absolute bottom-0 right-0 top-0 flex w-[min(92vw,400px)] flex-col overflow-hidden rounded-l-[28px] pt-[env(safe-area-inset-top)]">
            <div className="flex items-center gap-1 p-3">
              {tab('artist', 'Artist')}
              {tab('lyrics', 'Lyrics')}
              <button className="icon-btn ml-auto h-9 w-9" onClick={() => p.setPanel(null)} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            {p.panel === 'lyrics' ? (
              <div className="min-h-0 flex-1"><LyricsView /></div>
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
                <div className="flex flex-col items-center pt-2 text-center">
                  <Artwork key={a?.avatar ?? t.artistHandle} src={a?.avatar ?? t.artistAvatar} seed={t.artistHandle} className="h-32 w-32 ring-4 ring-white/15" rounded="rounded-full" />
                  <h2 className="h-display mt-3 flex items-center gap-1.5 text-2xl">{a?.name ?? t.artist}{(a?.verified ?? t.verified) && <BadgeCheck className="h-5 w-5 text-aura-cyan" />}</h2>
                  {a && <p className="mt-1 text-sm text-soft">{fmtCount(a.followers)} followers</p>}
                  {a?.location && <p className="mt-0.5 flex items-center gap-1 text-xs text-muted"><MapPin className="h-3.5 w-3.5" />{a.location}</p>}
                </div>
                {a && (
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <button onClick={() => toggleFollow({ handle: a.handle, name: a.name, avatar: a.avatar, source: a.source })} className={clsx('btn-glass', following && 'text-aura-cyan')}>
                      {following ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />} {following ? 'Following' : 'Follow'}
                    </button>
                    {a.tipUsername && <a href={tipUrl(a.tipUsername)} onClick={openPrimePay} className="btn-light"><Gift className="h-4 w-4" /> Tip</a>}
                    <Link href={artistHref(t)} onClick={() => { p.setPanel(null); p.setView('none'); }} className="btn-glass">Full profile</Link>
                  </div>
                )}
                {a?.bio && <p className="mt-4 whitespace-pre-line rounded-2xl bg-white/[0.06] p-4 text-sm leading-relaxed text-soft">{a.bio}</p>}
                {!a && !missing && <p className="flex justify-center p-6 text-soft"><Loader2 className="h-5 w-5 animate-spin" /></p>}
                {missing && <p className="p-6 text-center text-sm text-soft">Couldn’t load this profile right now.</p>}
                {a && data && data.tracks.length > 0 && (
                  <>
                    <p className="eyebrow px-2 pb-1 pt-5">Popular</p>
                    {data.tracks.slice(0, 5).map((x, i) => <TrackRow key={x.key} track={x} list={data.tracks} index={i} />)}
                  </>
                )}
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
