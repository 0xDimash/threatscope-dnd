import { describe, expect, it } from 'vitest';
import { HERO_RADIUS, MAX_DT, RUN_SPEED, WALK_SPEED, compass, stepOpen, type Blocker, type Vec2 } from './walkLogic';

const dist = (a: Vec2, b: Blocker): number => Math.hypot(a.x - b.x, a.z - b.z);

describe('stepOpen', () => {
  it('moves freely and clamps long frames', () => {
    const p = stepOpen({ x: 0, z: 0 }, { x: 0, z: -1 }, false, 0.016, []);
    expect(p.x).toBeCloseTo(0, 9);
    expect(p.z).toBeCloseTo(-WALK_SPEED * 0.016, 9);
    expect(stepOpen({ x: 0, z: 0 }, { x: 0, z: -1 }, false, 1, [])).toEqual(
      stepOpen({ x: 0, z: 0 }, { x: 0, z: -1 }, false, MAX_DT, []),
    );
  });

  it('stops head-on in front of a blocker', () => {
    const b: Blocker = { x: 0, z: -2, r: 0.5 };
    let p: Vec2 = { x: 0, z: 0 };
    for (let i = 0; i < 400; i++) {
      p = stepOpen(p, { x: 0, z: -1 }, true, 0.016, [b]);
      expect(dist(p, b)).toBeGreaterThanOrEqual(b.r + HERO_RADIUS - 1e-9);
    }
    expect(dist(p, b)).toBeLessThan(b.r + HERO_RADIUS + RUN_SPEED * MAX_DT);
  });

  it('slides along a blocker when pushed diagonally', () => {
    const b: Blocker = { x: 0, z: 0, r: 0.5 };
    let p: Vec2 = { x: -1, z: 0 };
    for (let i = 0; i < 100; i++) {
      p = stepOpen(p, { x: 1, z: 0.3 }, false, 0.016, [b]);
      expect(dist(p, b)).toBeGreaterThanOrEqual(b.r + HERO_RADIUS - 1e-9);
    }
    expect(p.z).toBeGreaterThan(0.1);
  });

  it('never ends inside any of ten blockers over 1000 random run steps', () => {
    let s = 12345;
    const rnd = (): number => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const blockers: Blocker[] = Array.from({ length: 10 }, (_, i) => ({ x: (i % 5) * 1.4 - 2.8, z: Math.floor(i / 5) * 1.6 - 0.8, r: 0.3 + rnd() * 0.3 }));
    let p: Vec2 = { x: -4, z: -4 };
    for (let i = 0; i < 1000; i++) {
      const a = rnd() * Math.PI * 2;
      p = stepOpen(p, { x: Math.cos(a), z: Math.sin(a) }, true, 0.05, blockers);
      for (const b of blockers) expect(dist(p, b)).toBeGreaterThanOrEqual(b.r + HERO_RADIUS - 1e-9);
    }
  });

  it('lets a hero who starts inside a blocker walk out but not deeper', () => {
    const b: Blocker = { x: 0, z: 0, r: 0.5 };
    const start: Vec2 = { x: 0.1, z: 0 };
    const away = stepOpen(start, { x: 1, z: 0 }, false, 0.016, [b]);
    expect(dist(away, b)).toBeGreaterThan(dist(start, b));
    const toward = stepOpen(start, { x: -1, z: 0 }, false, 0.016, [b]);
    expect(dist(toward, b)).toBeGreaterThanOrEqual(dist(start, b) - 1e-9);
  });
});

describe('compass', () => {
  const o = { x: 0, z: 0 };
  it('is 0 for a target straight ahead and PI/2 for one on the right', () => {
    expect(compass(o, { x: 0, z: -10 }, 0).angle).toBeCloseTo(0, 9);
    expect(compass(o, { x: 10, z: 0 }, 0).angle).toBeCloseTo(Math.PI / 2, 9);
  });
  it('follows the camera yaw', () => {
    expect(compass(o, { x: -10, z: 0 }, Math.PI / 2).angle).toBeCloseTo(0, 9);
  });
  it('reports the distance', () => {
    expect(compass(o, { x: 3, z: 4 }, 0).dist).toBeCloseTo(5, 9);
  });
});
