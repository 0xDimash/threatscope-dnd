import { describe, expect, it } from 'vitest';
import { bonusLines, scoreRoll } from './breachScreen';

const tr = (k: string, p?: Record<string, string | number>): string => `${k}:${p?.n}/${p?.bonus}`;

describe('bonusLines', () => {
  it('lists streak, alarm and HP with their signed effect', () => {
    expect(bonusLines({ best: 6, alarm: 30, hpLost: 2 }, tr)).toEqual([
      'breach.streak:6/+2',
      'breach.alarm:30/-1',
      'breach.hp:2/-2',
    ]);
  });

  it('clamps the streak bonus at four', () => {
    expect(bonusLines({ best: 15, alarm: 0, hpLost: 0 }, tr)[0]).toBe('breach.streak:15/+4');
  });

  it('shows zero rather than minus zero', () => {
    expect(bonusLines({ best: 0, alarm: 10, hpLost: 0 }, tr)).toEqual([
      'breach.streak:0/0',
      'breach.alarm:10/0',
      'breach.hp:0/0',
    ]);
  });
});

describe('bonusLines plan', () => {
  const trPlan = (k: string, p?: Record<string, string | number>): string =>
    p?.plan === undefined ? k : `${k}:${p.plan}`;

  it('adds no plan line for the steady plan', () => {
    expect(bonusLines({ best: 0, alarm: 0, hpLost: 0 }, trPlan)).toHaveLength(3);
    expect(bonusLines({ best: 0, alarm: 0, hpLost: 0 }, trPlan, 'steady')).toHaveLength(3);
  });

  it('names the chosen plan when it is not steady', () => {
    expect(bonusLines({ best: 6, alarm: 0, hpLost: 0 }, trPlan, 'careful')[3]).toBe(
      'breach.plan:brief.plan.careful',
    );
    expect(bonusLines({ best: 0, alarm: 0, hpLost: 0 }, trPlan, 'bold')[3]).toBe(
      'breach.plan:brief.plan.bold',
    );
  });
});

describe('scoreRoll', () => {
  it('keeps the roll the dice showed', () => {
    expect(scoreRoll(20, 0)).toEqual({ roll: 20, total: 20, tier: 'crit' });
    expect(scoreRoll(1, 4)).toEqual({ roll: 1, total: 5, tier: 'bad' });
  });

  it('uses the same tier bands as the breach roll', () => {
    expect(scoreRoll(10, 4).tier).toBe('good');
    expect(scoreRoll(4, 3).tier).toBe('bad');
    expect(scoreRoll(4, 4).tier).toBe('ok');
  });
});
