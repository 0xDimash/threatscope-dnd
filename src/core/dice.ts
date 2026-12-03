import type { CheckResult, Rng } from './types'

/**
 * Small deterministic PRNG so tests and offline content can replay the same run.
 * Returns a function producing 0 <= x < 1.
 */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0

  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function rollD20(rng: Rng): number {
  const draw = Math.floor(rng() * 20)
  return Math.min(19, Math.max(0, draw)) + 1
}

export function check(rng: Rng, bonus: number, difficulty: number): CheckResult {
  const roll = rollD20(rng)
  const total = roll + bonus
  const crit = roll === 20 ? 'success' : roll === 1 ? 'fail' : 'none'
  const success = crit === 'success' ? true : crit === 'fail' ? false : total >= difficulty

  return { roll, total, success, crit }
}
