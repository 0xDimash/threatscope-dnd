/**
 * Sound, all synthesized with the Web Audio API. There are no audio files.
 * The mute switch is stored like the Quality setting (localStorage, in-memory fallback).
 */

export type SoundName = 'roll' | 'find' | 'report' | 'sell' | 'hit' | 'levelup';

export interface Note {
  freq: number;
  /** seconds after the sound starts */
  at: number;
  dur: number;
  type: OscillatorType;
  gain: number;
  /** optional glide target in Hz */
  to?: number;
}

export const SOUNDS: Record<SoundName, Note[]> = {
  // a short rattle of clicks, like a die on stone
  roll: [0, 0.07, 0.13, 0.2, 0.26, 0.34].map((at, i) => ({ freq: 180 + i * 35, at, dur: 0.05, type: 'square' as const, gain: 0.09 })),
  find: [
    { freq: 660, at: 0, dur: 0.12, type: 'triangle', gain: 0.16 },
    { freq: 990, at: 0.1, dur: 0.22, type: 'triangle', gain: 0.16 },
  ],
  report: [
    { freq: 523, at: 0, dur: 0.12, type: 'sine', gain: 0.18 },
    { freq: 659, at: 0.1, dur: 0.12, type: 'sine', gain: 0.18 },
    { freq: 784, at: 0.2, dur: 0.28, type: 'sine', gain: 0.18 },
  ],
  sell: [
    { freq: 1200, at: 0, dur: 0.06, type: 'square', gain: 0.08 },
    { freq: 1600, at: 0.07, dur: 0.14, type: 'square', gain: 0.08 },
  ],
  hit: [{ freq: 220, at: 0, dur: 0.32, type: 'sawtooth', gain: 0.2, to: 60 }],
  levelup: [
    { freq: 392, at: 0, dur: 0.1, type: 'triangle', gain: 0.17 },
    { freq: 523, at: 0.09, dur: 0.1, type: 'triangle', gain: 0.17 },
    { freq: 659, at: 0.18, dur: 0.1, type: 'triangle', gain: 0.17 },
    { freq: 1047, at: 0.27, dur: 0.35, type: 'triangle', gain: 0.17 },
  ],
};

const KEY = 'tsdnd.mute';

export function parseMuted(v: unknown): boolean {
  return v === '1';
}

let muted = false;
let loaded = false;

export function isMuted(): boolean {
  if (!loaded) {
    loaded = true;
    try {
      if (typeof localStorage !== 'undefined') muted = parseMuted(localStorage.getItem(KEY));
    } catch {
      // keep the default
    }
  }
  return muted;
}

export function setMuted(m: boolean): void {
  muted = m;
  loaded = true;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, m ? '1' : '0');
  } catch {
    // keep in-memory value
  }
  if (m) stopHum();
  else if (humWanted) startHum();
}

let ctx: AudioContext | null = null;

/** The shared AudioContext, created on first use. Null when the browser has no Web Audio. */
export function audioContext(): AudioContext | null {
  if (ctx) return ctx;
  const Ctor = typeof window !== 'undefined' ? (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) : undefined;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Plays one sound. Does nothing when muted or when the browser has no Web Audio. */
export function play(name: SoundName): void {
  if (isMuted()) return;
  const c = audioContext();
  if (!c) return;
  if (c.state === 'suspended') void c.resume();
  const t0 = c.currentTime;
  for (const n of SOUNDS[name]) {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = n.type;
    osc.frequency.setValueAtTime(n.freq, t0 + n.at);
    if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, t0 + n.at + n.dur);
    g.gain.setValueAtTime(0.0001, t0 + n.at);
    g.gain.exponentialRampToValueAtTime(n.gain, t0 + n.at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.at + n.dur);
    osc.connect(g).connect(c.destination);
    osc.start(t0 + n.at);
    osc.stop(t0 + n.at + n.dur + 0.02);
  }
}

let humWanted = false;
let hum: { stop(): void } | null = null;

/** A quiet low drone under the game. Call it from a user gesture; it respects the mute switch. */
export function startHum(): void {
  humWanted = true;
  if (hum || isMuted()) return;
  const c = audioContext();
  if (!c) return;
  if (c.state === 'suspended') void c.resume();
  const g = c.createGain();
  g.gain.value = 0.025;
  const a = c.createOscillator();
  const b = c.createOscillator();
  a.type = 'sine';
  b.type = 'sine';
  a.frequency.value = 55;
  b.frequency.value = 82.5;
  a.connect(g);
  b.connect(g);
  g.connect(c.destination);
  a.start();
  b.start();
  hum = {
    stop() {
      a.stop();
      b.stop();
      g.disconnect();
    },
  };
}

export function stopHum(): void {
  hum?.stop();
  hum = null;
}
