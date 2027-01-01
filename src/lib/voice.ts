'use client';
import { aurora } from './ai';

/** The DJ's voice: Aurora AI's own, or the best one on the device if that can't be had. */
let clip: HTMLAudioElement | null = null;
let turn = 0;

export function hush() {
  turn++;
  clip?.pause();
  clip = null;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) speechSynthesis.cancel();
}

function deviceVoice(line: string, duck: (on: boolean) => void) {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(line);
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'));
  const best = [/natural|neural/i, /en-(KE|NG|ZA)/, /google uk english male|daniel|guy|male/i].map((r) => voices.find((v) => r.test(`${v.name} ${v.lang}`))).find(Boolean);
  if (best) u.voice = best;
  u.pitch = 0.85;
  u.rate = 1.04;
  u.onstart = () => duck(true);
  u.onend = u.onerror = () => duck(false);
  speechSynthesis.speak(u);
}

export async function speakLine(line: string, duck: (on: boolean) => void) {
  hush();
  const mine = turn;
  const r = await aurora<{ audio?: string }>({ mode: 'voice', text: line }, 15000);
  if (mine !== turn) return;
  if (!r?.audio) return deviceVoice(line, duck);
  const a = new Audio(`data:audio/wav;base64,${r.audio}`);
  clip = a;
  a.onplaying = () => duck(true);
  a.onended = a.onerror = () => duck(false);
  a.onpause = () => duck(false);
  a.play().catch(() => { if (mine === turn) deviceVoice(line, duck); });
}
