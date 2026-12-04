import { beforeEach, describe, expect, it, vi } from 'vitest';

function makeStorage(initial?: Map<string, string>): Storage {
  const store = initial ?? new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  } as Storage;
}

describe('riskOf', () => {
  it('is high at 5 marks or 3 patrols', async () => {
    const { riskOf } = await import('./briefing');
    expect(riskOf(5, 0)).toBe('high');
    expect(riskOf(6, 1)).toBe('high');
    expect(riskOf(3, 3)).toBe('high');
    expect(riskOf(1, 4)).toBe('high');
  });

  it('is low at 3 or fewer marks and 1 or fewer patrols', async () => {
    const { riskOf } = await import('./briefing');
    expect(riskOf(3, 1)).toBe('low');
    expect(riskOf(2, 0)).toBe('low');
    expect(riskOf(0, 0)).toBe('low');
  });

  it('is medium otherwise', async () => {
    const { riskOf } = await import('./briefing');
    expect(riskOf(4, 1)).toBe('medium');
    expect(riskOf(3, 2)).toBe('medium');
    expect(riskOf(5, 3)).toBe('high');
  });
});

describe('planBonus', () => {
  it('adds 2 only to the careful plan', async () => {
    const { planBonus } = await import('./briefing');
    expect(planBonus('careful')).toBe(2);
    expect(planBonus('steady')).toBe(0);
    expect(planBonus('bold')).toBe(0);
  });
});

describe('applyPlan', () => {
  it('leaves the steady plan alone', async () => {
    const { applyPlan } = await import('./briefing');
    expect(applyPlan({ tokens: 3, xpMult: 1, alert: 0 }, 'steady')).toEqual({ tokens: 3, xpMult: 1, alert: 0 });
  });

  it('trades xp for the careful plan bonus', async () => {
    const { applyPlan } = await import('./briefing');
    expect(applyPlan({ tokens: 3, xpMult: 1, alert: 0 }, 'careful')).toEqual({ tokens: 3, xpMult: 0.85, alert: 0 });
    expect(applyPlan({ tokens: 4, xpMult: 1.25, alert: 0 }, 'careful')).toEqual({ tokens: 4, xpMult: 1.06, alert: 0 });
    expect(applyPlan({ tokens: 5, xpMult: 1.5, alert: 1 }, 'careful')).toEqual({ tokens: 5, xpMult: 1.28, alert: 1 });
  });

  it('trades tokens for xp on the bold plan, never below one token', async () => {
    const { applyPlan } = await import('./briefing');
    expect(applyPlan({ tokens: 3, xpMult: 1, alert: 0 }, 'bold')).toEqual({ tokens: 2, xpMult: 1.25, alert: 0 });
    expect(applyPlan({ tokens: 5, xpMult: 1.5, alert: 0 }, 'bold')).toEqual({ tokens: 4, xpMult: 1.88, alert: 0 });
    expect(applyPlan({ tokens: 1, xpMult: 1, alert: 1 }, 'bold')).toEqual({ tokens: 1, xpMult: 1.25, alert: 1 });
  });

  it('does not mutate its input', async () => {
    const { applyPlan } = await import('./briefing');
    const mods = { tokens: 3, xpMult: 1, alert: 0 };
    applyPlan(mods, 'bold');
    expect(mods).toEqual({ tokens: 3, xpMult: 1, alert: 0 });
  });
});

describe('briefed flag', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('is false before the first briefing', async () => {
    vi.stubGlobal('localStorage', makeStorage());
    const { briefedBefore } = await import('./briefing');
    expect(briefedBefore()).toBe(false);
  });

  it('remembers the briefing across a reload', async () => {
    vi.stubGlobal('localStorage', makeStorage());
    let b = await import('./briefing');
    b.markBriefed();
    expect(b.briefedBefore()).toBe(true);
    expect(localStorage.getItem('tsdnd.briefed')).toBe('1');

    vi.resetModules();
    b = await import('./briefing');
    expect(b.briefedBefore()).toBe(true);
  });

  it('keeps working when storage throws', async () => {
    const throwing = {
      getItem: () => {
        throw new Error('boom');
      },
      setItem: () => {
        throw new Error('boom');
      },
    };
    vi.stubGlobal('localStorage', throwing);
    const { briefedBefore, markBriefed } = await import('./briefing');
    expect(() => briefedBefore()).not.toThrow();
    expect(briefedBefore()).toBe(false);
    expect(() => markBriefed()).not.toThrow();
    expect(briefedBefore()).toBe(true);
  });

  it('falls back to memory when storage is missing', async () => {
    vi.stubGlobal('localStorage', undefined);
    const { briefedBefore, markBriefed } = await import('./briefing');
    expect(briefedBefore()).toBe(false);
    markBriefed();
    expect(briefedBefore()).toBe(true);
  });
});
