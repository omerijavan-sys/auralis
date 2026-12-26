'use client';
import clsx from 'clsx';
import { ChevronLeft, Orbit, Waves } from 'lucide-react';
import { FX_PRESETS, usePlayer, type FxPreset } from './PlayerProvider';

export function FxPanel() {
  const p = usePlayer();
  const slider = (label: string, key: 'bass' | 'mid' | 'treble', min: number, max: number) => {
    const v = p.fx[key];
    const pct = ((v - min) / (max - min)) * 100;
    return (
      <label className="block">
        <div className="mb-1 flex justify-between text-[13px]"><span className="text-soft">{label}</span><span className="tabular-nums text-white">{v > 0 ? '+' : ''}{v} dB</span></div>
        <input type="range" className="aura-range" min={min} max={max} step={1} value={v} style={{ ['--p' as string]: `${pct}%` }}
          onChange={(e) => p.setFx({ [key]: Number(e.target.value) })} />
      </label>
    );
  };
  return (
    <div className="flex max-h-[62vh] flex-col">
      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-3">
        <button className="icon-btn h-9 w-9" onClick={() => p.setView('now')} aria-label="Back"><ChevronLeft className="h-5 w-5" /></button>
        <div>
          <p className="font-display text-lg font-bold">Aura FX</p>
          <p className="text-[12px] text-soft">Shape the sound in real time</p>
        </div>
      </div>
      <div className="space-y-5 overflow-y-auto p-5">
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(FX_PRESETS) as FxPreset[]).map((k) => (
            <button key={k} onClick={() => p.setFx({ preset: k })}
              className={clsx('rounded-2xl border px-2 py-3 text-[13px] font-semibold transition',
                p.fx.preset === k ? 'border-transparent text-white shadow-[0_0_24px_-4px_rgba(var(--c1),.9)]' : 'border-white/10 bg-white/[0.04] text-soft hover:text-white')}
              style={p.fx.preset === k ? { background: 'linear-gradient(135deg, rgba(var(--c1),.55), rgba(var(--c2),.35))' } : undefined}>
              {FX_PRESETS[k].label}
            </button>
          ))}
        </div>
        {slider('Bass', 'bass', -6, 12)}
        {slider('Voice', 'mid', -6, 6)}
        {slider('Sparkle', 'treble', -6, 8)}
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => p.setFx({ orbit: !p.fx.orbit })}
            className={clsx('flex items-center gap-3 rounded-2xl border p-3 text-left transition', p.fx.orbit ? 'border-aura-cyan/50 bg-aura-cyan/10' : 'border-white/10 bg-white/[0.04]')}>
            <Orbit className={clsx('h-6 w-6', p.fx.orbit ? 'text-aura-cyan' : 'text-soft')} />
            <span><span className="block text-sm font-semibold">8D Orbit</span><span className="block text-[11.5px] text-soft">Sound circles your head</span></span>
          </button>
          <button onClick={() => p.setFx({ wide: !p.fx.wide })}
            className={clsx('flex items-center gap-3 rounded-2xl border p-3 text-left transition', p.fx.wide ? 'border-aura-pink/50 bg-aura-pink/10' : 'border-white/10 bg-white/[0.04]')}>
            <Waves className={clsx('h-6 w-6', p.fx.wide ? 'text-aura-pink' : 'text-soft')} />
            <span><span className="block text-sm font-semibold">Wide Stage</span><span className="block text-[11.5px] text-soft">Bigger, roomier sound</span></span>
          </button>
        </div>
        <p className="text-[11.5px] text-muted">Best with headphones. FX work on songs whose server shares the sound wave; others play untouched.</p>
      </div>
    </div>
  );
}
