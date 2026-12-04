import { describe, expect, it } from 'vitest';
import { cycleIndex, focusDelta, hotkeyOf } from './keys';

describe('cycleIndex', () => {
  it('moves forward and wraps', () => {
    expect(cycleIndex(0, 3, 1)).toBe(1);
    expect(cycleIndex(2, 3, 1)).toBe(0);
  });

  it('moves backward and wraps', () => {
    expect(cycleIndex(0, 3, -1)).toBe(2);
    expect(cycleIndex(1, 2, -1)).toBe(0);
  });

  it('returns -1 for an empty list', () => {
    expect(cycleIndex(0, 0, 1)).toBe(-1);
    expect(cycleIndex(0, 0, -1)).toBe(-1);
  });
});

describe('hotkeyOf', () => {
  it('maps digits and letters', () => {
    expect(hotkeyOf('Digit3')).toBe('3');
    expect(hotkeyOf('KeyE')).toBe('E');
  });

  it('maps the named keys', () => {
    expect(hotkeyOf('Enter')).toBe('Enter');
    expect(hotkeyOf('Escape')).toBe('Escape');
    expect(hotkeyOf('Space')).toBe('Space');
  });

  it('ignores other keys', () => {
    expect(hotkeyOf('F5')).toBeNull();
    expect(hotkeyOf('Digit0')).toBeNull();
  });
});

describe('focusDelta', () => {
  it('moves up and left backward', () => {
    expect(focusDelta('ArrowUp')).toBe(-1);
    expect(focusDelta('ArrowLeft')).toBe(-1);
  });

  it('moves down, right and Tab forward', () => {
    expect(focusDelta('ArrowDown')).toBe(1);
    expect(focusDelta('ArrowRight')).toBe(1);
    expect(focusDelta('Tab')).toBe(1);
  });

  it('leaves other keys alone', () => {
    expect(focusDelta('KeyA')).toBe(0);
  });
});
