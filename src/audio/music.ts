/**
 * Procedural music for the rhythm board and the beat clock it carries.
 * Everything is synthesized with Web Audio; there are no audio files.
 * When the audio context is missing or not running the scheduler keeps its
 * bookkeeping on the wall clock and stays silent, so the game never freezes.
 */
import { HOP } from '../board/beat';
import { audioContext, isMuted } from './sound';

/** 8th notes: a bar is 8 steps = 2 s at 120 BPM. */
export const STEP = 0.25;
const LOOKAHEAD = 0.1;
const TICK_MS = 25;
const ARP = [220, 261.63, 293.66, 329.63, 392];

export interface Layers {
  kick: boolean;
  bass: boolean;
  hat: boolean;
  arp: boolean;
  drone: boolean;
  tension: 0 | 1 | 2;
}

export function layersFor(streak: number, alarm: number): Layers {
  return {
    kick: true,
    bass: streak >= 1,
    hat: streak >= 3,
    arp: streak >= 6,
    drone: alarm >= 30,
    tension: alarm >= 75 ? 2 : alarm >= 50 ? 1 : 0,
  };
}

export interface Step {
  index: number;
  time: number;
}

/**
 * Lists the steps due before `now + lookahead`. `index` counts from the first
 * step at `next`, so a caller keeps its own running count for the pattern.
 */
export function scheduleAhead(
  next: number,
  now: number,
  lookahead: number,
): { steps: Step[]; next: number } {
  const end = now + lookahead;
  const steps: Step[] = [];
  let time = next;
  while (time < end) {
    steps.push({ index: steps.length, time });
    time += STEP;
  }
  return { steps, next: time };
}

export function chooseClock(ctx: { state: string; currentTime: number } | null): 'audio' | 'performance' {
  return pickMode(ctx?.state ?? null, false);
}

/** Audio time is usable only once the context is (or has become) running. */
export function pickMode(state: string | null, resumed: boolean): 'audio' | 'performance' {
  return state === 'running' || (state === 'suspended' && resumed) ? 'audio' : 'performance';
}

export interface Music {
  start(): void;
  stop(): void;
  setIntensity(streak: number, alarm: number): void;
  now(): number;
  readonly t0: number;
  readonly running: boolean;
}

interface Tone {
  type: OscillatorType;
  freq: number;
  dur: number;
  gain: number;
  to?: number;
}

function tone(ctx: AudioContext, time: number, t: Tone): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = t.type;
  osc.frequency.setValueAtTime(t.freq, time);
  if (t.to !== undefined) osc.frequency.exponentialRampToValueAtTime(t.to, time + t.dur);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(t.gain, time + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + t.dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(time);
  osc.stop(time + t.dur + 0.02);
}

/** Plays the layers due on one step. `i` is the position in the 8-step bar. */
function playStep(ctx: AudioContext, time: number, i: number, layers: Layers): void {
  if (layers.kick && i % 2 === 0) tone(ctx, time, { type: 'sine', freq: 120, to: 45, dur: 0.18, gain: 0.35 });
  if (layers.hat && i % 2 === 1) tone(ctx, time, { type: 'square', freq: 7000, dur: 0.03, gain: 0.02 });
  if (layers.bass && (i === 0 || i === 4)) tone(ctx, time, { type: 'sawtooth', freq: 55, dur: 0.22, gain: 0.11 });
  if (layers.arp) tone(ctx, time, { type: 'triangle', freq: ARP[i % ARP.length], dur: 0.12, gain: 0.05 });
  if (layers.drone && i === 0) {
    tone(ctx, time, { type: 'sine', freq: 55, dur: 1.9, gain: 0.035 });
    tone(ctx, time, { type: 'sine', freq: 82.5, dur: 1.9, gain: 0.035 });
  }
  if (layers.tension > 0 && i === 4) {
    const top = layers.tension === 2 ? 700 : 420;
    tone(ctx, time, { type: 'square', freq: top * 0.4, to: top, dur: 0.22, gain: 0.015 });
    tone(ctx, time, { type: 'square', freq: top * 0.4 * 1.01, to: top * 1.01, dur: 0.22, gain: 0.015 });
  }
}

export function createMusic(): Music {
  let running = false;
  let starting = false;
  let t0 = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  let pending: ReturnType<typeof setTimeout> | null = null;
  let startId = 0;
  let mode: 'audio' | 'performance' = 'performance';
  let nextTime = 0;
  let layers = layersFor(0, 0);

  const fallbackNow = (): number =>
    (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;

  const clockNow = (): number => {
    const ctx = audioContext();
    return mode === 'audio' && ctx ? ctx.currentTime : fallbackNow();
  };

  const tick = (): void => {
    const ctx = audioContext();
    const now = clockNow();
    // A hidden tab or a long frame stall must not flood the context with past notes.
    if (nextTime < now - STEP) nextTime = now;
    const { steps, next } = scheduleAhead(nextTime, now, LOOKAHEAD);
    nextTime = next;
    if (mode === 'audio' && ctx && !isMuted()) {
      for (const s of steps) {
        const i = Math.round((s.time - t0) / STEP) % 8;
        playStep(ctx, s.time, i, layers);
      }
    }
  };

  const begin = (ctx: AudioContext | null, resumed: boolean): void => {
    mode = pickMode(ctx?.state ?? null, resumed);
    running = true;
    const base = clockNow();
    t0 = Math.ceil((base + 0.5) / HOP) * HOP;
    nextTime = t0;
    timer = setInterval(tick, TICK_MS);
  };

  const start = (): void => {
    if (running || starting) return;
    // Until the clock is decided, now() must stay on the performance clock.
    mode = 'performance';
    const ctx = audioContext();
    if (!ctx || ctx.state !== 'suspended') {
      begin(ctx, false);
      return;
    }
    starting = true;
    const id = ++startId;
    let settled = false;
    const finish = (resumed: boolean): void => {
      if (settled || id !== startId) return;
      settled = true;
      starting = false;
      if (pending !== null) {
        clearTimeout(pending);
        pending = null;
      }
      begin(ctx, resumed);
    };
    // Never wait forever for a browser that may not resolve resume().
    pending = setTimeout(() => finish(false), 300);
    void ctx.resume().then(
      () => finish(true),
      () => finish(false),
    );
  };

  const stop = (): void => {
    running = false;
    starting = false;
    startId++;
    if (pending !== null) {
      clearTimeout(pending);
      pending = null;
    }
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  return {
    start,
    stop,
    setIntensity(streak: number, alarm: number): void {
      layers = layersFor(streak, alarm);
    },
    now: clockNow,
    get t0(): number {
      return t0;
    },
    get running(): boolean {
      return running;
    },
  };
}
