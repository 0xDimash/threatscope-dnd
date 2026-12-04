/** Pure arrow-sequence minigame. No DOM. */
import { hash3, mulberry32 } from '../world/gen';

export type Arrow = 'up' | 'down' | 'left' | 'right';

const ARROWS: Arrow[] = ['up', 'down', 'left', 'right'];

export function sequenceFor(seed: number, length = 4): Arrow[] {
  const rng = mulberry32(hash3(seed, 11, 5));
  const n = Math.max(0, Math.floor(length));
  return Array.from({ length: n }, () => ARROWS[Math.floor(rng() * ARROWS.length)]);
}

export function step(
  seq: Arrow[],
  progress: number,
  input: Arrow,
): { progress: number; ok: boolean; done: boolean } {
  if (seq[progress] !== input) return { progress, ok: false, done: false };
  const next = progress + 1;
  return { progress: next, ok: true, done: next >= seq.length };
}
