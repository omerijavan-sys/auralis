'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Radio, Users, Zap } from 'lucide-react';
import { isRoomCode, newRoomCode } from '@/lib/rooms';

export default function TogetherPage() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const ok = isRoomCode(code);
  return (
    <div className="mx-auto max-w-3xl pt-2 lg:pt-6">
      <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass relative overflow-hidden rounded-[32px] p-7 text-center sm:p-12">
        <div aria-hidden className="absolute left-1/2 top-0 h-72 w-72 -translate-x-1/2 -translate-y-1/3 rounded-full bg-gradient-to-br from-cyan-400 via-violet-500 to-fuchsia-500 opacity-60 blur-[80px]" />
        <div className="relative mx-auto flex w-fit -space-x-3">
          {['from-amber-300 to-rose-500', 'from-cyan-300 to-indigo-500', 'from-fuchsia-400 to-violet-600', 'from-lime-300 to-emerald-500'].map((g, i) => (
            <span key={g} className={`h-12 w-12 rounded-full bg-gradient-to-br ${g} ring-4 ring-ink`} style={{ zIndex: 4 - i }} />
          ))}
        </div>
        <h1 className="h-display relative mt-6 text-4xl sm:text-5xl">Listen <span className="text-aura">together</span></h1>
        <p className="relative mx-auto mt-3 max-w-md text-soft">One room, one beat. Everyone hears the same song at the same second, wherever they are. React live and chat while it plays.</p>
        <div className="relative mt-8 flex flex-col items-center gap-4">
          <button className="btn-aura px-7 py-3.5 text-base" onClick={() => router.push(`/room/${newRoomCode()}?host=1`)}>
            <Radio className="h-5 w-5" /> Start a room
          </button>
          <div className="flex w-full max-w-sm items-center gap-2">
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
              placeholder="Room code" className="input text-center font-display text-lg tracking-[0.4em]" />
            <button disabled={!ok} onClick={() => router.push(`/room/${code}`)} className="btn-light shrink-0 px-5 py-3">Join</button>
          </div>
        </div>
      </motion.section>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {[
          { icon: Zap, t: 'In sync', d: 'The host plays, everyone follows, down to the second.' },
          { icon: Users, t: 'Live reactions', d: 'Fire, hearts and chat float over the music.' },
          { icon: Radio, t: 'Any song', d: 'The whole world catalogue and every Auralis Original.' },
        ].map(({ icon: Icon, t, d }) => (
          <div key={t} className="glass rounded-[24px] p-5"><Icon className="h-5 w-5 text-aura-cyan" /><p className="mt-3 font-semibold">{t}</p><p className="mt-1 text-sm text-soft">{d}</p></div>
        ))}
      </div>
    </div>
  );
}
