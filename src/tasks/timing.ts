/** Pure patch-timing minigame. No DOM. */
import { hash3, mulberry32 } from '../world/gen';

export interface TimingState {
  hits: number;
  need: number;
}

const PERIOD = 1.6;

/** A green zone of 0.2 to 0.28 of the bar, fully inside it. */
export function zoneAt(seed: number): { centre: number; width: number } {
  const rng = mulberry32(hash3(seed, 5, 11));
  const width = 0.2 + rng() * 0.08;
  return { centre: width / 2 + rng() * (1 - width), width };
}

/** Triangle wave 0..1 with a seeded phase, one full sweep every 1.6 s. */
export function markerAt(t: number, seed: number): number {
  const phase = (hash3(seed, 2, 9) % 16) / 16;
  const p = (((t / PERIOD + phase) % 1) + 1) % 1;
  return p < 0.5 ? p * 2 : 2 - p * 2;
}

export function press(
  state: TimingState,
  marker: number,
  zone: { centre: number; width: number },
): { state: TimingState; hit: boolean; done: boolean } {
  const hit = Math.abs(marker - zone.centre) <= zone.width / 2;
  const hits = hit ? state.hits + 1 : 0;
  return { state: { hits, need: state.need }, hit, done: hits >= state.need };
}
