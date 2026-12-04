import { describe, expect, it } from 'vitest';
import { alarmAfter, breachBonus, breachRoll, modsFor } from './breach';

describe('breachBonus', () => {
  it('rewards streaks and punishes alarm and hp loss', () => {
    expect(breachBonus({ best: 0, alarm: 0, hpLost: 0 })).toBe(0);
    expect(breachBonus({ best: 3, alarm: 0, hpLost: 0 })).toBe(1);
    expect(breachBonus({ best: 6, alarm: 0, hpLost: 0 })).toBe(2);
    expect(breachBonus({ best: 0, alarm: 25, hpLost: 0 })).toBe(-1);
    expect(breachBonus({ best: 0, alarm: 0, hpLost: 2 })).toBe(-2);
    expect(breachBonus({ best: 6, alarm: 25, hpLost: 1 })).toBe(0);
  });

  it('is clamped to -4..4', () => {
    expect(breachBonus({ best: 300, alarm: 0, hpLost: 0 })).toBe(4);
    expect(breachBonus({ best: 0, alarm: 1000, hpLost: 10 })).toBe(-4);
  });
});

describe('breachRoll', () => {
  // rollD20 draws floor(rng * 20) + 1, so 0.99 gives 20 and 0 gives 1.
  const roll = (value: number) => () => value;

  it('roll 20 is always crit and roll 1 always bad', () => {
    expect(breachRoll(roll(0.99), -10).tier).toBe('crit');
    expect(breachRoll(roll(0), 30).tier).toBe('bad');
  });

  it('tiers by total', () => {
    // rng 0.45 gives a 10.
    expect(breachRoll(roll(0.45), 4)).toEqual({ roll: 10, total: 14, tier: 'good' });
    expect(breachRoll(roll(0.45), -2)).toEqual({ roll: 10, total: 8, tier: 'ok' });
    expect(breachRoll(roll(0.45), -3)).toEqual({ roll: 10, total: 7, tier: 'bad' });
  });
});

describe('modsFor', () => {
  it('gives the effects of each tier', () => {
    expect(modsFor('crit')).toEqual({ tokens: 5, xpMult: 1.5, alert: 0 });
    expect(modsFor('good')).toEqual({ tokens: 4, xpMult: 1.25, alert: 0 });
    expect(modsFor('ok')).toEqual({ tokens: 3, xpMult: 1, alert: 0 });
    expect(modsFor('bad')).toEqual({ tokens: 2, xpMult: 1, alert: 1 });
  });
});

describe('alarmAfter', () => {
  it('clears on a win and rises on a loss', () => {
    expect(alarmAfter(true, 80)).toBe(0);
    expect(alarmAfter(false, 40)).toBe(40);
    expect(alarmAfter(false, 10)).toBe(60);
  });
});
