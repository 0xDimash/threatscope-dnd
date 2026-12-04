/**
 * Sound, all synthesized with the Web Audio API. There are no audio files.
 * The mute switch is stored like the Quality setting (localStorage, in-memory fallback).
 */

export type SoundName =
  | 'roll'
  | 'find'
  | 'report'
  | 'sell'
  | 'hit'
  | 'levelup'
  | 'doorBoom'
  | 'bossDoor'
  | 'gateOpen'
  | 'gateLocked'
  | 'step'
  | 'bump';

/** A burst of filtered noise: the grit under a door slam, a stone scrape, a footstep. */
export interface Noise {
  at: number;
  dur: number;
  gain: number;
  /** low-pass cutoff in Hz at the start and the end of the burst */
  from: number;
  to: number;
}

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
  // a heavy door swinging shut: a short creak, then the boom, then a smaller rebound
  doorBoom: [
    { freq: 150, at: 0, dur: 0.3, type: 'sawtooth', gain: 0.04, to: 105 },
    { freq: 95, at: 0.3, dur: 1.1, type: 'sine', gain: 0.3, to: 26 },
    { freq: 58, at: 0.3, dur: 1.3, type: 'sine', gain: 0.28, to: 24 },
    { freq: 170, at: 0.3, dur: 0.3, type: 'triangle', gain: 0.2, to: 50 },
    { freq: 75, at: 0.62, dur: 0.6, type: 'sine', gain: 0.14, to: 30 },
  ],
  // the boss gate: the same slam, longer and lower, with a second slam and a dying rumble
  bossDoor: [
    { freq: 130, at: 0, dur: 0.45, type: 'sawtooth', gain: 0.05, to: 80 },
    { freq: 80, at: 0.45, dur: 1.6, type: 'sine', gain: 0.3, to: 22 },
    { freq: 50, at: 0.45, dur: 1.8, type: 'sine', gain: 0.3, to: 21 },
    { freq: 150, at: 0.45, dur: 0.4, type: 'triangle', gain: 0.22, to: 40 },
    { freq: 66, at: 0.85, dur: 0.9, type: 'sine', gain: 0.18, to: 26 },
    { freq: 45, at: 1.2, dur: 1.2, type: 'sawtooth', gain: 0.05, to: 28 },
  ],
  // the gate unlocks: stone grinding up, then a clean click
  gateOpen: [
    { freq: 60, at: 0, dur: 0.9, type: 'sawtooth', gain: 0.07, to: 110 },
    { freq: 880, at: 0.9, dur: 0.15, type: 'triangle', gain: 0.14 },
    { freq: 1320, at: 1.0, dur: 0.3, type: 'triangle', gain: 0.14 },
  ],
  gateLocked: [
    { freq: 130, at: 0, dur: 0.14, type: 'triangle', gain: 0.22, to: 70 },
    { freq: 90, at: 0.1, dur: 0.18, type: 'sine', gain: 0.2, to: 45 },
  ],
  step: [{ freq: 95, at: 0, dur: 0.08, type: 'triangle', gain: 0.1, to: 55 }],
  bump: [{ freq: 110, at: 0, dur: 0.22, type: 'sine', gain: 0.26, to: 42 }],
};

export const NOISE: Partial<Record<SoundName, Noise[]>> = {
  doorBoom: [
    { at: 0.3, dur: 0.9, gain: 0.55, from: 1100, to: 80 },
    { at: 0.62, dur: 0.45, gain: 0.2, from: 500, to: 70 },
    { at: 0, dur: 0.3, gain: 0.05, from: 700, to: 300 },
  ],
  bossDoor: [
    { at: 0.45, dur: 1.4, gain: 0.6, from: 1000, to: 60 },
    { at: 0.85, dur: 0.7, gain: 0.28, from: 500, to: 60 },
  ],
  gateOpen: [{ at: 0, dur: 0.9, gain: 0.22, from: 150, to: 900 }],
  gateLocked: [{ at: 0, dur: 0.12, gain: 0.18, from: 900, to: 200 }],
  step: [{ at: 0, dur: 0.05, gain: 0.1, from: 500, to: 160 }],
  bump: [{ at: 0, dur: 0.16, gain: 0.2, from: 600, to: 120 }],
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
    osc.connect(g).connect(master(c));
    osc.start(t0 + n.at);
    osc.stop(t0 + n.at + n.dur + 0.02);
  }
  for (const b of NOISE[name] ?? []) {
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(b.from, t0 + b.at);
    lp.frequency.exponentialRampToValueAtTime(Math.max(20, b.to), t0 + b.at + b.dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0 + b.at);
    g.gain.exponentialRampToValueAtTime(b.gain, t0 + b.at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + b.at + b.dur);
    src.connect(lp).connect(g).connect(master(c));
    src.start(t0 + b.at);
    src.stop(t0 + b.at + b.dur + 0.02);
  }
}

let bus: DynamicsCompressorNode | null = null;
/** One soft limiter in front of the speakers, so a layered boom never clips. */
function master(c: AudioContext): AudioNode {
  if (bus && bus.context === c) return bus;
  bus = c.createDynamicsCompressor();
  bus.threshold.value = -14;
  bus.knee.value = 12;
  bus.ratio.value = 8;
  bus.attack.value = 0.003;
  bus.release.value = 0.25;
  bus.connect(c.destination);
  return bus;
}

let noise: AudioBuffer | null = null;
/** Two seconds of white noise, made once and shared by every burst. */
function noiseBuffer(c: AudioContext): AudioBuffer {
  if (noise && noise.sampleRate === c.sampleRate) return noise;
  const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  noise = buf;
  return buf;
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
