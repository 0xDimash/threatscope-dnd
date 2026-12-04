/** Pure briefing logic for Mira: risk, plan choice and the first-briefing flag. No Three.js, no DOM. */

export type Plan = 'careful' | 'steady' | 'bold';
export type Risk = 'low' | 'medium' | 'high';

export function riskOf(marks: number, patrols: number): Risk {
  if (marks >= 5 || patrols >= 3) return 'high';
  if (marks <= 3 && patrols <= 1) return 'low';
  return 'medium';
}

export function planBonus(plan: Plan): number {
  return plan === 'careful' ? 2 : 0;
}

function round2(n: number): number {
  // The epsilon makes 1.275 round up despite its binary representation being slightly under.
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function applyPlan(
  m: { tokens: number; xpMult: number; alert: number },
  plan: Plan,
): { tokens: number; xpMult: number; alert: number } {
  switch (plan) {
    case 'careful':
      return { ...m, xpMult: round2(m.xpMult * 0.85) };
    case 'bold':
      return { ...m, tokens: Math.max(1, m.tokens - 1), xpMult: round2(m.xpMult * 1.25) };
    case 'steady':
      return { ...m };
  }
}

const KEY = 'tsdnd.briefed';

let briefed = false;
let loaded = false;

export function briefedBefore(): boolean {
  if (!loaded) {
    loaded = true;
    try {
      if (typeof localStorage !== 'undefined') briefed = localStorage.getItem(KEY) === '1';
    } catch {
      // keep the default
    }
  }
  return briefed;
}

export function markBriefed(): void {
  briefed = true;
  loaded = true;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, '1');
  } catch {
    // keep in-memory value
  }
}
