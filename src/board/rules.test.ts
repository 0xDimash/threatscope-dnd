import { describe, expect, it } from 'vitest';
import {
  MAX_ALARM,
  MAX_HP,
  applyJudgement,
  applySave,
  isDown,
  newRun,
  patrolHit,
  revive,
  trapDc,
  trapSave,
  type Run,
} from './rules';

const run = (over: Partial<Run> = {}): Run => ({ ...newRun(), ...over });

describe('run rules', () => {
  it('perfect raises the streak and lowers the alarm', () => {
    const out = applyJudgement(run({ streak: 2, best: 2, alarm: 10 }), 'perfect');
    expect(out).toEqual({ hp: MAX_HP, streak: 3, best: 3, alarm: 6 });
  });

  it('miss resets the streak and raises the alarm by 15', () => {
    const out = applyJudgement(run({ streak: 4, best: 4, alarm: 10 }), 'miss');
    expect(out).toEqual({ hp: MAX_HP, streak: 0, best: 4, alarm: 25 });
  });

  it('alarm stays within 0 and 100', () => {
    expect(applyJudgement(run({ alarm: 0 }), 'perfect').alarm).toBe(0);
    expect(applyJudgement(run({ alarm: 95 }), 'miss').alarm).toBe(MAX_ALARM);
  });

  it('best keeps the highest streak', () => {
    expect(applyJudgement(run({ streak: 3, best: 9 }), 'perfect').best).toBe(9);
    expect(revive(run({ best: 7 })).best).toBe(7);
  });
});

describe('trap save', () => {
  it('trapDc grows with alarm and caps at 18', () => {
    expect(trapDc(0)).toBe(8);
    expect(trapDc(50)).toBe(13);
    expect(trapDc(100)).toBe(18);
  });

  it('trapSave: roll 20 always saves, roll 1 always fails', () => {
    const top = trapSave(() => 0.99, 100);
    expect(top).toEqual({ roll: 20, dc: 18, saved: true, nat20: true, nat1: false });
    const bottom = trapSave(() => 0, 0);
    expect(bottom).toEqual({ roll: 1, dc: 8, saved: false, nat20: false, nat1: true });
  });

  it('failed save costs 1 hp, nat20 lowers alarm by 20', () => {
    const failed = applySave(
      run({ hp: 5, alarm: 50 }),
      { roll: 5, dc: 13, saved: false, nat20: false, nat1: false },
    );
    expect(failed).toEqual({ hp: 4, alarm: 50, streak: 0, best: 0 });
    const crit = applySave(
      run({ hp: 5, alarm: 50 }),
      { roll: 20, dc: 13, saved: true, nat20: true, nat1: false },
    );
    expect(crit).toEqual({ hp: 5, alarm: 30, streak: 0, best: 0 });
  });

  it('patrolHit costs hp and alarm', () => {
    const out = patrolHit(run({ hp: 5, alarm: 10, streak: 3, best: 3 }));
    expect(out).toEqual({ hp: 4, alarm: 30, streak: 0, best: 3 });
    expect(patrolHit(run({ hp: 1, alarm: 95 })).hp).toBe(0);
  });

  it('isDown at 0 hp and revive restores', () => {
    expect(isDown(run({ hp: 0 }))).toBe(true);
    expect(isDown(run({ hp: 1 }))).toBe(false);
    expect(revive(run({ hp: 0, alarm: 80, streak: 0, best: 7 }))).toEqual({
      hp: MAX_HP,
      alarm: 0,
      streak: 0,
      best: 7,
    });
  });
});
