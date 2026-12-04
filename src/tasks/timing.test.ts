import { describe, expect, it } from 'vitest';
import { markerAt, press, zoneAt } from './timing';

describe('zoneAt', () => {
  it('stays inside the bar', () => {
    for (let seed = 0; seed < 100; seed += 1) {
      const zone = zoneAt(seed);
      expect(zone.width).toBeGreaterThanOrEqual(0.2);
      expect(zone.width).toBeLessThanOrEqual(0.28);
      expect(zone.centre - zone.width / 2).toBeGreaterThanOrEqual(0);
      expect(zone.centre + zone.width / 2).toBeLessThanOrEqual(1);
    }
  });
});

describe('markerAt', () => {
  it('sweeps 0 to 1 and back', () => {
    const seed = 11;
    let min = Infinity;
    let max = -Infinity;
    for (let t = 0; t < 3.2; t += 0.002) {
      const v = markerAt(t, seed);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
    expect(min).toBeLessThan(0.02);
    expect(max).toBeGreaterThan(0.98);
  });

  it('repeats every 1.6 s', () => {
    const seed = 5;
    for (let t = 0; t < 1.6; t += 0.05) {
      expect(markerAt(t, seed)).toBeCloseTo(markerAt(t + 1.6, seed), 10);
    }
  });
});

describe('press', () => {
  const zone = { centre: 0.5, width: 0.2 };

  it('adds a hit inside the zone and the third finishes', () => {
    const first = press({ hits: 0, need: 3 }, 0.5, zone);
    expect(first).toMatchObject({ hit: true, done: false });
    expect(first.state.hits).toBe(1);

    const second = press(first.state, 0.55, zone);
    const third = press(second.state, 0.45, zone);
    expect(third.hit).toBe(true);
    expect(third.state.hits).toBe(3);
    expect(third.done).toBe(true);
  });

  it('resets hits outside the zone', () => {
    const miss = press({ hits: 2, need: 3 }, 0.75, zone);
    expect(miss.hit).toBe(false);
    expect(miss.state.hits).toBe(0);
    expect(miss.done).toBe(false);
  });
});
