import { describe, expect, it } from 'vitest';
import { flashTimes } from './taskScreens';

describe('flashTimes', () => {
  it('starts at zero and steps by the given delay', () => {
    expect(flashTimes(4, 600)).toEqual([0, 600, 1200, 1800]);
  });

  it('has no flashes for an empty sequence', () => {
    expect(flashTimes(0, 600)).toEqual([]);
    expect(flashTimes(-2, 600)).toEqual([]);
  });
});
