'use client';
import { useState } from 'react';
import clsx from 'clsx';
import { Disc3, Loader2, Play, Send, Square, Volume2, VolumeX } from 'lucide-react';
import { useDj } from '@/components/dj/DjProvider';
import { usePlayer } from '@/components/player/PlayerProvider';
import { TrackRow } from '@/components/Tracks';

const ASKS = ['Surprise me', 'Amapiano for a night out', 'Bongo and Kenyan love songs', 'Gym energy', 'Calm focus, few words', 'Sunday gospel'];

export function DjView() {
  const dj = useDj();
  const p = usePlayer();
  const [words, setWords] = useState('');
  const upNext = dj.on ? p.queue.slice(p.index, p.index + 8) : [];
  const go = (w: string) => { void dj.start(w === 'Surprise me' ? '' : w); setWords(''); };

  return (
    <div className="mx-auto max-w-2xl pt-2">
      <section className="glass relative overflow-hidden rounded-[32px] p-6 text-center sm:p-9">
        <span aria-hidden className="absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-gradient-to-br from-aura-violet via-aura-pink to-aura-cyan opacity-40 blur-[80px]" />
        <div className="relative">
          <span className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 via-fuchsia-500 to-cyan-400 shadow-[0_0_50px_-8px_rgba(168,85,247,.9)]">
            <Disc3 className={clsx('h-12 w-12', (dj.busy || (dj.on && p.playing)) && 'animate-spin')} />
          </span>
          <h1 className="h-display mt-4 text-3xl">Aurora AI DJ</h1>
          <p className="mt-1 text-sm text-soft">Say what you feel like. The DJ builds the set and keeps it going.</p>
          <div className="mt-5 flex justify-center gap-2">
            <button className="btn-aura px-6 py-3" disabled={dj.busy} onClick={() => go(words)}>
              {dj.busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 fill-white" />} {dj.on ? 'New set' : 'Start the DJ'}
            </button>
            {dj.on && <button className="btn-glass" onClick={dj.stop}><Square className="h-4 w-4" /> Stop DJ</button>}
            {dj.canSpeak && (
              <button className="btn-glass" onClick={() => dj.setVoice(!dj.voice)} aria-label={dj.voice ? 'Turn the DJ voice off' : 'Turn the DJ voice on'}>
                {dj.voice ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
            )}
          </div>
          <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (words.trim()) go(words); }}>
            <input className="input" value={words} maxLength={200} onChange={(e) => setWords(e.target.value)} placeholder="e.g. 90s R&B for a late drive" aria-label="Ask the DJ" />
            <button className="btn-light h-12 w-12 shrink-0 p-0" disabled={dj.busy || !words.trim()} aria-label="Send"><Send className="h-4 w-4" /></button>
          </form>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {ASKS.map((a) => <button key={a} className="glass-pill px-3 py-1.5 text-xs" disabled={dj.busy} onClick={() => go(a)}>{a}</button>)}
          </div>
        </div>
      </section>

      {dj.said.length > 0 && (
        <section className="mt-5 space-y-2" aria-live="polite">
          {dj.said.slice(0, 3).map((line, i) => <p key={`${i}-${line}`} className={clsx('glass rounded-[22px] px-5 py-3.5 text-[15px] leading-relaxed', i > 0 && 'opacity-50')}>{line}</p>)}
        </section>
      )}
      {upNext.length > 0 && (
        <section className="mt-6">
          <h2 className="h-display mb-2 px-1 text-xl">In the mix</h2>
          <div className="glass rounded-[26px] p-2">{upNext.map((t, i) => <TrackRow key={t.key} track={t} list={p.queue} index={p.index + i} />)}</div>
        </section>
      )}
    </div>
  );
}
