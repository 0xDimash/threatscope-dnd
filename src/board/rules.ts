import type { Judgement } from './beat';

export const MAX_HP = 5;
export const MAX_ALARM = 100;

export interface Run {
  hp: number;
  alarm: number;
  streak: number;
  best: number;
}

export const newRun = (): Run => ({ hp: MAX_HP, alarm: 0, streak: 0, best: 0 });

const clampAlarm = (alarm: number): number => Math.max(0, Math.min(MAX_ALARM, alarm));
const clampHp = (hp: number): number => Math.max(0, Math.min(MAX_HP, hp));

/** Perfect and good lower the alarm; a miss resets the streak and raises it. */
export function applyJudgement(run: Run, j: Judgement): Run {
  if (j === 'perfect') {
    const streak = run.streak + 1;
    return { ...run, streak, best: Math.max(run.best, streak), alarm: clampAlarm(run.alarm - 4) };
  }
  if (j === 'good') return { ...run, alarm: clampAlarm(run.alarm - 1) };
  return { ...run, streak: 0, alarm: clampAlarm(run.alarm + 15) };
}

/** The trap DC rises by one for every 10 alarm, capped below a fair d20. */
export function trapDc(alarm: number): number {
  return Math.min(18, 8 + Math.floor(alarm / 10));
}

export interface Save {
  roll: number;
  dc: number;
  saved: boolean;
  nat20: boolean;
  nat1: boolean;
}

export function trapSave(rng: () => number, alarm: number): Save {
  const roll = 1 + Math.floor(rng() * 20);
  const dc = trapDc(alarm);
  const nat20 = roll === 20;
  const nat1 = roll === 1;
  const saved = !nat1 && (roll >= dc || nat20);
  return { roll, dc, saved, nat20, nat1 };
}

export function applySave(run: Run, s: Save): Run {
  return {
    ...run,
    hp: s.saved ? run.hp : clampHp(run.hp - 1),
    alarm: clampAlarm(s.nat20 ? run.alarm - 20 : run.alarm),
  };
}

export function patrolHit(run: Run): Run {
  return { ...run, hp: clampHp(run.hp - 1), alarm: clampAlarm(run.alarm + 20), streak: 0 };
}

export const isDown = (run: Run): boolean => run.hp <= 0;

export function revive(run: Run): Run {
  return { ...run, hp: MAX_HP, alarm: 0, streak: 0 };
}
