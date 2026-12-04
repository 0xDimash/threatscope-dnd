import { describe, expect, it } from 'vitest';
import { getLevel, getSyncRhythm, parseLevel, setLevel, setSyncRhythm } from './level';

describe('level', () => {
  it('parses easy, and anything else is normal', () => {
    expect(parseLevel('easy')).toBe('easy');
    expect(parseLevel('sync')).toBe('normal');
    expect(parseLevel('normal')).toBe('normal');
    expect(parseLevel(null)).toBe('normal');
    expect(parseLevel('hard')).toBe('normal');
  });

  it('defaults to normal and remembers a change', () => {
    expect(getLevel()).toBe('normal');
    setLevel('easy');
    expect(getLevel()).toBe('easy');
    setLevel('normal');
    expect(getLevel()).toBe('normal');
  });

  it('keeps the sync rhythm switch apart from the level', () => {
    expect(getSyncRhythm()).toBe(false);
    setSyncRhythm(true);
    expect(getSyncRhythm()).toBe(true);
    expect(getLevel()).toBe('normal');
    setSyncRhythm(false);
  });
});
