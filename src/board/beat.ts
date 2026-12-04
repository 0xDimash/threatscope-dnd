/** Pure beat timing and hit judging for the rhythm board. No Three.js, no DOM. */

export const BPM = 120;
/** Seconds per beat. */
export const BEAT = 0.5;
/** Seconds per hop: one hop every second beat. */
export const HOP = 1;
export const PERFECT_WINDOW = 0.09;
export const GOOD_WINDOW = 0.18;

export type Judgement = 'perfect' | 'good' | 'miss';

/** Whole hops elapsed since t0. */
export function hopIndexAt(t: number, t0: number): number {
  return Math.floor((t - t0) / HOP);
}

/** 0 on a downbeat, rising to just under 1 before the next. */
export function phase(t: number, t0: number): number {
  const p = ((t - t0) % HOP) / HOP;
  return p < 0 ? p + 1 : p;
}

/** Seconds a press should spend hopping: an early press lands on the next downbeat, a late one moves at once. */
export function hopDelay(offset: number): number {
  return offset < 0 ? -offset : 0.12;
}

export function judge(press: number, t0: number): { judgement: Judgement; index: number; offset: number } {
  const index = Math.round((press - t0) / HOP);
  const offset = press - (t0 + index * HOP);
  const abs = Math.abs(offset);
  const judgement: Judgement = abs <= PERFECT_WINDOW ? 'perfect' : abs <= GOOD_WINDOW ? 'good' : 'miss';
  return { judgement, index, offset };
}

/** One accepted press per downbeat index. */
export function createHopGate(): {
  try(press: number, t0: number): { judgement: Judgement; index: number; offset: number } | null;
} {
  let used: number | null = null;
  return {
    try(press, t0) {
      const result = judge(press, t0);
      if (result.index === used) return null;
      used = result.index;
      return result;
    },
  };
}
