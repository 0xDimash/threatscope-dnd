import { describe, expect, it } from 'vitest';
import { sequenceFor, step } from './sequence';

describe('sequenceFor', () => {
  it('is deterministic', () => {
    expect(sequenceFor(42)).toEqual(sequenceFor(42));
  });

  it('has the requested length and only arrows', () => {
    expect(sequenceFor(1)).toHaveLength(4);
    expect(sequenceFor(1, 6)).toHaveLength(6);
    for (const arrow of sequenceFor(9, 20)) {
      expect(['up', 'down', 'left', 'right']).toContain(arrow);
    }
  });
});

describe('step', () => {
  const seq: Array<'up' | 'down'> = ['up', 'down'];

  it('advances on the right arrow', () => {
    expect(step(seq, 0, 'up')).toEqual({ progress: 1, ok: true, done: false });
  });

  it('fails on the wrong arrow', () => {
    expect(step(seq, 0, 'left')).toEqual({ progress: 0, ok: false, done: false });
  });

  it('is done at the end', () => {
    expect(step(seq, 1, 'down')).toEqual({ progress: 2, ok: true, done: true });
  });
});
