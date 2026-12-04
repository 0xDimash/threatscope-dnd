/** Pure "spot the fake message" round. No DOM. */
import { hash3, mulberry32 } from '../world/gen';

export interface PhishRound {
  mails: Array<{ key: string }>;
  fake: 0 | 1 | 2;
}

/** Two real-looking messages and one fake, picked by seed; three cards in total. */
export function phishRound(seed: number): PhishRound {
  const rng = mulberry32(hash3(seed, 3, 7));
  const pool = [1, 2, 3, 4, 5, 6, 7, 8];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const fakeKey = `task.phish.f${1 + Math.floor(rng() * 8)}`;
  const fake = Math.floor(rng() * 3) as 0 | 1 | 2;
  const keys = pool.slice(0, 2).map((n) => `task.phish.m${n}`);
  keys.splice(fake, 0, fakeKey);
  return { mails: keys.map((key) => ({ key })), fake };
}

export function checkPhish(round: PhishRound, pick: number): boolean {
  return pick === round.fake;
}
