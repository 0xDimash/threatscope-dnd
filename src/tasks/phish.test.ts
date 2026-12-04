import { describe, expect, it } from 'vitest';
import { checkPhish, phishRound } from './phish';

describe('phishRound', () => {
  it('is deterministic per seed', () => {
    expect(phishRound(7)).toEqual(phishRound(7));
  });

  it('puts the fake at the stated index', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const round = phishRound(seed);
      expect(round.fake).toBeGreaterThanOrEqual(0);
      expect(round.fake).toBeLessThanOrEqual(2);
      expect(round.mails[round.fake].key).toMatch(/^task\.phish\.f[1-8]$/);
      round.mails.forEach((mail, i) => {
        if (i !== round.fake) expect(mail.key).toMatch(/^task\.phish\.m[1-8]$/);
      });
    }
  });

  it('has distinct mail keys', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const keys = phishRound(seed).mails.map((mail) => mail.key);
      expect(new Set(keys).size).toBe(3);
    }
  });
});

describe('checkPhish', () => {
  it('accepts only the fake', () => {
    const round = phishRound(3);
    expect(checkPhish(round, round.fake)).toBe(true);
    for (let i = 0; i < 3; i += 1) {
      if (i !== round.fake) expect(checkPhish(round, i)).toBe(false);
    }
    expect(checkPhish(round, 3)).toBe(false);
  });
});
