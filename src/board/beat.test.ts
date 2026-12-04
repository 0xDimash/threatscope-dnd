import { describe, expect, it } from 'vitest';
import {
  GOOD_WINDOW,
  HOP,
  PERFECT_WINDOW,
  createHopGate,
  hopDelay,
  hopIndexAt,
  judge,
  phase,
} from './beat';

describe('judge', () => {
  it('judges a press on the downbeat as perfect', () => {
    expect(judge(10, 10)).toEqual({ judgement: 'perfect', index: 0, offset: 0 });
  });

  it('judges 0.12 s late as good', () => {
    const r = judge(10.12, 10);
    expect(r.judgement).toBe('good');
    expect(r.index).toBe(0);
    expect(r.offset).toBeCloseTo(0.12, 5);
  });

  it('judges 0.3 s off as miss', () => {
    expect(judge(10.3, 10).judgement).toBe('miss');
  });

  it('picks the nearest downbeat when early', () => {
    const r = judge(10.95, 10);
    expect(r.index).toBe(1);
    expect(r.offset).toBeCloseTo(-0.05, 5);
    expect(r.judgement).toBe('perfect');
  });
});

describe('phase', () => {
  it('is 0 on a downbeat and 0.5 halfway', () => {
    expect(phase(10, 10)).toBe(0);
    expect(phase(10.5, 10)).toBeCloseTo(0.5, 5);
  });
});

describe('hopIndexAt', () => {
  it('counts whole seconds from t0', () => {
    expect(hopIndexAt(10, 10)).toBe(0);
    expect(hopIndexAt(10.99, 10)).toBe(0);
    expect(hopIndexAt(11, 10)).toBe(1);
    expect(hopIndexAt(12.5, 10)).toBe(2);
  });
});

describe('createHopGate', () => {
  it('ignores a second press in the same hop window', () => {
    const gate = createHopGate();
    const first = gate.try(13.02, 10);
    expect(first).not.toBeNull();
    expect(first?.index).toBe(3);
    expect(gate.try(13.1, 10)).toBeNull();
    const next = gate.try(14.01, 10);
    expect(next).not.toBeNull();
    expect(next?.index).toBe(4);
  });
});

describe('hopDelay', () => {
  it('waits for the downbeat when the press is early', () => {
    expect(hopDelay(-0.3)).toBeCloseTo(0.3, 5);
  });

  it('is a short hop when the press is on or after the beat', () => {
    expect(hopDelay(0.2)).toBe(0.12);
    expect(hopDelay(0)).toBe(0.12);
  });
});

describe('windows', () => {
  it('are inclusive', () => {
    expect(judge(10 + PERFECT_WINDOW, 10).judgement).toBe('perfect');
    expect(judge(10 + GOOD_WINDOW, 10).judgement).toBe('good');
    expect(judge(10 + HOP / 2, 10).judgement).toBe('miss');
  });
});
