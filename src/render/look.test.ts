import { describe, expect, it } from 'vitest';
import { getRoundedVoxels, parseRounded, setRoundedVoxels } from './look';

describe('parseRounded', () => {
  it("is true only for '1'", () => {
    expect(parseRounded('1')).toBe(true);
    expect(parseRounded('0')).toBe(false);
    expect(parseRounded('true')).toBe(false);
    expect(parseRounded(null)).toBe(false);
    expect(parseRounded(undefined)).toBe(false);
  });
});

describe('rounded voxels setting', () => {
  it('is off by default', () => {
    expect(getRoundedVoxels()).toBe(false);
  });

  it('remembers a set value', () => {
    setRoundedVoxels(true);
    expect(getRoundedVoxels()).toBe(true);
    setRoundedVoxels(false);
    expect(getRoundedVoxels()).toBe(false);
  });
});
