import { describe, expect, it } from 'vitest';
import { runMode } from './flow';

describe('runMode', () => {
  it('uses the open world when walk mode is on at the start', () => {
    expect(runMode(true)).toBe('world');
  });

  it('uses the old room flow when walk mode is off at the start', () => {
    expect(runMode(false)).toBe('rooms');
  });
});
