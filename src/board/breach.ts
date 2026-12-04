/** Pure breach roll: turns board performance into a game-gate tier. No Three.js, no DOM. */

import { rollD20 } from '../core/dice';

export interface BoardStats {
  best: number;
  alarm: number;
  hpLost: number;
}

export type Tier = 'crit' | 'good' | 'ok' | 'bad';

export function breachBonus(s: BoardStats): number {
  const raw = Math.min(4, Math.floor(s.best / 3)) - Math.floor(s.alarm / 25) - s.hpLost;
  return Math.max(-4, Math.min(4, raw));
}

export function breachRoll(rng: () => number, bonus: number): { roll: number; total: number; tier: Tier } {
  const roll = rollD20(rng);
  const total = roll + bonus;
  const tier: Tier =
    roll === 1 ? 'bad' : roll === 20 || total >= 19 ? 'crit' : total <= 7 ? 'bad' : total >= 14 ? 'good' : 'ok';
  return { roll, total, tier };
}

export function modsFor(tier: Tier): { tokens: number; xpMult: number; alert: number } {
  switch (tier) {
    case 'crit':
      return { tokens: 5, xpMult: 1.5, alert: 0 };
    case 'good':
      return { tokens: 4, xpMult: 1.25, alert: 0 };
    case 'ok':
      return { tokens: 3, xpMult: 1, alert: 0 };
    case 'bad':
      return { tokens: 2, xpMult: 1, alert: 1 };
  }
}

export function alarmAfter(won: boolean, integrity: number): number {
  if (won) return 0;
  return integrity < 20 ? 60 : 40;
}
