'use client';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import clsx from 'clsx';
import { Copy, Crown, Headphones, Send, Share2 } from 'lucide-react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { Track } from '@/lib/types';
import { supabaseBrowser } from '@/lib/supabase/client';
import { DEMO, hasSupabase } from '@/lib/env';
import { isRoomCode } from '@/lib/rooms';
import { usePlayer } from '@/components/player/PlayerProvider';
import { useAuth } from '@/components/AuthProvider';
import { AuraOrb } from '@/components/player/AuraOrb';
import { Artwork } from '@/components/Artwork';
import { Avatar } from '@/components/Shell';
import { NotFoundCard } from '@/components/ArtistView';

interface Member { key: string; name: string; avatar: string | null; host: boolean; joinedAt: number }
interface ChatMsg { id: string; name: string; text: string; at: number }
interface Float { id: string; emoji: string; left: number }

const REACTIONS = ['🔥', '❤️', '🙌', '😮‍💨', '💃', '✨'];

export function RoomView({ code }: { code: string }) {
  const params = useSearchParams();
  const wantsHost = params.get('host') === '1';
  const p = usePlayer();
  const { me } = useAuth();
  const live = useRef(p);
  live.current = p;
  const [members, setMembers] = useState<Member[]>([]);
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [floats, setFloats] = useState<Float[]>([]);
  const [text, setText] = useState('');
  const [joined, setJoined] = useState(wantsHost);
  const [hostTrack, setHostTrack] = useState<Track | null>(null);
  const channel = useRef<RealtimeChannel | null>(null);
  const myKey = useRef(`${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`);
  const joinedAt = useRef(Date.now());
  const name = me?.name ?? 'Guest';

  // The host is whoever asked to host first; if they leave, the earliest member takes over.
  const host = [...members].sort((a, b) => Number(b.host) - Number(a.host) || a.joinedAt - b.joinedAt)[0];
  const iAmHost = host ? host.key === myKey.current : wantsHost;

  const float = (emoji: string) => {
    const f = { id: Math.random().toString(36), emoji, left: 10 + Math.random() * 80 };
    setFloats((x) => [...x.slice(-24), f]);
    setTimeout(() => setFloats((x) => x.filter((y) => y.id !== f.id)), 3300);
  };

  useEffect(() => {
    if (!isRoomCode(code)) return;
    if (DEMO || !hasSupabase()) {
      setMembers([
        { key: myKey.current, name, avatar: me?.avatar ?? null, host: true, joinedAt: 1 },
        { key: 'a', name: 'Wanjiru', avatar: null, host: false, joinedAt: 2 },
        { key: 'b', name: 'Otieno', avatar: null, host: false, joinedAt: 3 },
        { key: 'c', name: 'Amara', avatar: null, host: false, joinedAt: 4 },
      ]);
      setChat([
        { id: '1', name: 'Wanjiru', text: 'This drop is crazy 🔥', at: Date.now() - 60000 },
        { id: '2', name: 'Otieno', text: 'Play the amapiano one next', at: Date.now() - 30000 },
      ]);
      return;
    }
    const sb = supabaseBrowser();
    const ch = sb.channel(`auralis-room:${code}`, { config: { broadcast: { self: false }, presence: { key: myKey.current } } });
    channel.current = ch;
    ch.on('presence', { event: 'sync' }, () => {
      const state = ch.presenceState<Member>();
      setMembers(Object.values(state).map((v) => v[0]).filter(Boolean));
    });
    ch.on('broadcast', { event: 'state' }, ({ payload }) => {
      const st = payload as { track: Track; position: number; playing: boolean; sentAt: number; from: string };
      setHostTrack(st.track);
      if (!joinedRef.current) return;
      const drift = st.playing ? (Date.now() - st.sentAt) / 1000 : 0;
      live.current.syncTo(st.track, st.position + Math.min(drift, 3), st.playing);
    });
    ch.on('broadcast', { event: 'react' }, ({ payload }) => float((payload as { emoji: string }).emoji));
    ch.on('broadcast', { event: 'chat' }, ({ payload }) => setChat((c) => [...c.slice(-80), payload as ChatMsg]));
    ch.on('broadcast', { event: 'hello' }, () => {
      if (iAmHostRef.current) sendState();
    });
    ch.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await ch.track({ key: myKey.current, name, avatar: me?.avatar ?? null, host: wantsHost, joinedAt: joinedAt.current });
        ch.send({ type: 'broadcast', event: 'hello', payload: {} });
      }
    });
    return () => {
      ch.unsubscribe();
      channel.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, name]);

  const joinedRef = useRef(joined);
  joinedRef.current = joined;
  const iAmHostRef = useRef(iAmHost);
  iAmHostRef.current = iAmHost;

  function sendState() {
    const st = live.current;
    if (!channel.current || !st.current) return;
    const { streamUrl: _s, ...track } = st.current;
    void _s;
    channel.current.send({
      type: 'broadcast', event: 'state',
      payload: { track: { ...track, streamUrl: st.current.source === 'auralis' ? st.current.streamUrl : undefined }, position: st.getTime(), playing: st.playing, sentAt: Date.now(), from: myKey.current },
    });
  }

  // Host heartbeat and instant updates on change.
  useEffect(() => {
    if (!iAmHost) return;
    sendState();
    const iv = setInterval(sendState, 3000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iAmHost, p.current?.key, p.playing]);

  function react(emoji: string) {
    float(emoji);
    channel.current?.send({ type: 'broadcast', event: 'react', payload: { emoji } });
  }
  function say(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim().slice(0, 300);
    if (!t) return;
    const msg = { id: Math.random().toString(36).slice(2), name, text: t, at: Date.now() };
    setChat((c) => [...c, msg]);
    channel.current?.send({ type: 'broadcast', event: 'chat', payload: msg });
    setText('');
  }
  async function share() {
    const url = window.location.href.split('?')[0];
    try {
      if (navigator.share) await navigator.share({ title: 'Listen with me on Auralis', text: `Room ${code}`, url });
      else { await navigator.clipboard.writeText(url); p.notify('Room link copied'); }
    } catch { /* cancelled */ }
  }

  if (!isRoomCode(code)) return <NotFoundCard title="That room code doesn't look right" text="Codes are 6 letters and numbers." />;

  const track = p.current ?? hostTrack;

  return (
    <div className="relative pt-2 lg:pt-0">
      <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
        {floats.map((f) => <span key={f.id} className="absolute bottom-28 animate-rise text-4xl" style={{ left: `${f.left}%` }}>{f.emoji}</span>)}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_380px]">
        <section className="glass relative overflow-hidden rounded-[32px] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="eyebrow flex items-center gap-2"><span className="h-2 w-2 animate-pulse rounded-full bg-red-500 shadow-[0_0_10px_#ef4444]" /> Live room</p>
              <p className="h-display mt-1 text-3xl tracking-[0.25em]">{code}</p>
            </div>
            <div className="flex gap-2">
              <button className="btn-glass" onClick={() => { navigator.clipboard?.writeText(code); p.notify('Code copied'); }}><Copy className="h-4 w-4" /> Code</button>
              <button className="btn-light" onClick={share}><Share2 className="h-4 w-4" /> Invite</button>
            </div>
          </div>

          <div className="mt-6 flex flex-col items-center">
            <div className="relative flex h-[300px] w-[300px] items-center justify-center sm:h-[340px] sm:w-[340px]">
              <AuraOrb size={340} inner={0.58} className="absolute inset-0 h-full w-full" />
              {track ? (
                <Artwork src={track.artworkLarge ?? track.artwork} seed={track.key} className="relative h-[52%] w-[52%] animate-spinSlow shadow-2xl" rounded="rounded-full" />
              ) : (
                <span className="relative text-center text-sm text-soft">Waiting for the host<br />to play something</span>
              )}
            </div>
            {track && (
              <div className="mt-2 text-center">
                <p className="h-display text-2xl">{track.title}</p>
                <p className="text-soft">{track.artist}</p>
              </div>
            )}
            {!joined ? (
              <button className="btn-aura mt-6 px-7 py-3.5 text-base" onClick={() => { setJoined(true); channel.current?.send({ type: 'broadcast', event: 'hello', payload: {} }); }}>
                <Headphones className="h-5 w-5" /> Tap to join the sound
              </button>
            ) : iAmHost ? (
              <p className="mt-5 flex items-center gap-2 text-sm text-aura-gold"><Crown className="h-4 w-4" /> You&apos;re the host. Play anything, everyone follows.
                {!p.current && <Link href="/" className="underline">Pick a song</Link>}
              </p>
            ) : (
              <p className="mt-5 text-sm text-soft">In sync with {host?.name ?? 'the host'}</p>
            )}
            <div className="mt-6 flex gap-2">
              {REACTIONS.map((e) => (
                <button key={e} onClick={() => react(e)} className="glass flex h-12 w-12 items-center justify-center rounded-2xl text-2xl transition hover:scale-110 active:scale-90">{e}</button>
              ))}
            </div>
          </div>
        </section>

        <section className="glass flex h-[560px] flex-col overflow-hidden rounded-[32px]">
          <div className="border-b border-white/10 p-4">
            <p className="text-sm font-semibold">{members.length || 1} listening</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {members.map((m) => (
                <span key={m.key} className={clsx('flex items-center gap-1.5 rounded-full bg-white/[0.06] py-1 pl-1 pr-3 text-xs', m.key === host?.key && 'ring-1 ring-aura-gold/60')}>
                  <Avatar src={m.avatar} name={m.name} size={22} /> {m.name}{m.key === host?.key && <Crown className="h-3 w-3 text-aura-gold" />}
                </span>
              ))}
            </div>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {chat.length === 0 && <p className="pt-10 text-center text-sm text-muted">Say something. Everyone in the room sees it.</p>}
            {chat.map((m) => (
              <div key={m.id}>
                <p className="text-xs font-semibold text-aura-cyan">{m.name}</p>
                <p className="mt-0.5 inline-block rounded-2xl rounded-tl-md bg-white/[0.07] px-3 py-2 text-sm">{m.text}</p>
              </div>
            ))}
          </div>
          <form onSubmit={say} className="flex gap-2 border-t border-white/10 p-3">
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Message the room" className="input py-2.5" maxLength={300} />
            <button className="btn-aura h-11 w-11 shrink-0 p-0" aria-label="Send"><Send className="h-4 w-4" /></button>
          </form>
        </section>
      </div>
    </div>
  );
}
