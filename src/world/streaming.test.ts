import { describe, expect, it } from 'vitest';
import { chunkKey, chunkOf } from './gen';
import { KEEP_RADIUS, LOAD_RADIUS, MAX_BUILDS_PER_FRAME, chunkPlan } from './streaming';

const around = (cx: number, cz: number, r = LOAD_RADIUS): Set<string> => {
  const s = new Set<string>();
  for (let x = cx - r; x <= cx + r; x++) for (let z = cz - r; z <= cz + r; z++) s.add(chunkKey(x, z));
  return s;
};

describe('chunkPlan', () => {
  it('loads the 25 chunks around the hero from nothing, own chunk first', () => {
    const plan = chunkPlan(new Set(), 0, 0);
    expect(plan.load).toHaveLength(25);
    expect(plan.load[0]).toEqual({ cx: 0, cz: 0 });
    expect(plan.unload).toEqual([]);
  });

  it('moving one chunk loads a new column and keeps the old one (hysteresis)', () => {
    const plan = chunkPlan(around(0, 0), 1, 0);
    expect(plan.load).toHaveLength(5);
    expect(plan.unload).toEqual([]);
  });

  it('moving two chunks unloads the far column', () => {
    const plan = chunkPlan(around(0, 0), 2, 0);
    expect(plan.load).toHaveLength(10);
    expect(plan.unload).toHaveLength(5);
    expect(KEEP_RADIUS).toBeGreaterThan(LOAD_RADIUS);
  });

  it('running diagonally across many borders keeps the hero chunk loaded and builds at most two per frame', () => {
    const loaded = new Set<string>();
    let x = 0;
    let z = 0;
    for (let frame = 0; frame < 2000; frame++) {
      x += 0.047 * 0.7071;
      z -= 0.047 * 0.7071;
      const { cx, cz } = chunkOf(x, z);
      const plan = chunkPlan(loaded, cx, cz);
      const builds = plan.load.slice(0, MAX_BUILDS_PER_FRAME);
      expect(builds.length).toBeLessThanOrEqual(MAX_BUILDS_PER_FRAME);
      for (const b of builds) {
        const key = chunkKey(b.cx, b.cz);
        expect(loaded.has(key)).toBe(false);
        loaded.add(key);
      }
      plan.unload.forEach((k) => loaded.delete(k));
      expect(loaded.has(chunkKey(cx, cz))).toBe(true);
      if (frame === 12) expect([...around(cx, cz)].every((k) => loaded.has(k))).toBe(true);
    }
  });
});
