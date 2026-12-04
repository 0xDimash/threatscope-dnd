import { describe, expect, it } from 'vitest';
import { buildRoom, wallRow } from './rooms';

describe('rooms', () => {
  it('cuts a doorway into the low rows only', () => {
    const row = wallRow(0, true);
    expect(row).toHaveLength(40);
    const dots = [...row].flatMap((c, i) => (c === '.' ? [i] : []));
    expect(dots).toEqual([16, 17, 18, 19, 20, 21, 22]);
    expect(wallRow(20, true).slice(16, 23)).not.toContain('.');
  });

  it('keeps the wall solid without a doorway', () => {
    expect(wallRow(0, false)).not.toContain('.');
  });

  it('leaves the centre prop out in walk mode', () => {
    expect(buildRoom('vault', { walk: true }).children.length).toBeLessThan(
      buildRoom('vault').children.length,
    );
  });
});
