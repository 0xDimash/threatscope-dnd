import { describe, expect, it } from 'vitest';
import { runMode } from './flow';

describe('runMode', () => {
  it('picks the board by default when walk is on', () => {
    expect(runMode(true)).toBe('board');
  });

  it('honours an explicit overworld of world', () => {
    expect(runMode(true, 'world')).toBe('world');
    expect(runMode(true, 'board')).toBe('board');
  });

  it('is rooms when walk is off whatever the overworld', () => {
    expect(runMode(false)).toBe('rooms');
    expect(runMode(false, 'world')).toBe('rooms');
  });
});
