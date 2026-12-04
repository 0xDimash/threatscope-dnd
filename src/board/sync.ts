import { GOOD_WINDOW, HOP, PERFECT_WINDOW, type Judgement } from './beat';

/**
 * A beat grid that learns the player's own rhythm instead of keeping the music's. Mistakes are allowed:
 * a press far from the grid is a miss and teaches nothing; presses near it pull the grid's phase and
 * tempo towards the player, so a steady player ends up hitting perfect on their own beat.
 */
export const SYNC_PHASE = 0.5; // how much of a timing error moves the grid
export const SYNC_TEMPO = 0.35; // how much of it changes the tempo
export const SYNC_REACH = 0.4; // beyond this share of a hop a press is a mistake
export const MIN_HOP = 0.5;
export const MAX_HOP = 1.6;
/** A pause this many hops long starts a new phrase: the next press sets the beat. */
export const SYNC_IDLE = 2.5;

export interface SyncGrid {
  readonly hop: number;
  /** 0 on the player's beat, rising to just under 1 before the next. */
  phase(now: number): number;
  try(press: number): { judgement: Judgement; offset: number } | null;
}

export function createSyncGrid(start: number, hop = HOP): SyncGrid {
  let ref = start;
  let period = hop;
  let last: number | null = null;

  return {
    get hop() {
      return period;
    },
    phase(now) {
      const p = ((now - ref) % period) / period;
      return p < 0 ? p + 1 : p;
    },
    try(press) {
      // a double press on one beat counts once
      if (last !== null && press - last < period * 0.45) return null;
      // the first press of a phrase sets the beat
      if (last === null || press - last > period * SYNC_IDLE) {
        ref = press;
        last = press;
        return { judgement: 'good', offset: 0 };
      }
      last = press;
      const k = Math.max(1, Math.round((press - ref) / period));
      const offset = press - (ref + k * period);
      const abs = Math.abs(offset);
      if (abs > period * SYNC_REACH) return { judgement: 'miss', offset };
      const judgement: Judgement = abs <= PERFECT_WINDOW ? 'perfect' : abs <= GOOD_WINDOW ? 'good' : 'miss';
      // learn from this press: shift the beat to it, and speed up or slow down with it
      period = Math.min(MAX_HOP, Math.max(MIN_HOP, period + (SYNC_TEMPO * offset) / k));
      ref = ref + k * period + SYNC_PHASE * offset;
      // ref now sits on the (partly corrected) beat just reached
      return { judgement, offset };
    },
  };
}
