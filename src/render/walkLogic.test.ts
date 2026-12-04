import { describe, expect, it } from 'vitest';
import {
  DOOR_HALF,
  MAX_DT,
  REACH,
  RUN_SPEED,
  WALK_SPEED,
  boundsFor,
  chamberZ,
  doorCrossed,
  nearestPoint,
  rotateDir,
  snapHeading,
  searchPoints,
  stepHero,
  type Vec2,
} from './walkLogic';

/** Walk with a fixed direction for `seconds`, like the frame loop does. */
function walk(start: Vec2, dir: Vec2, running: boolean, seconds: number): Vec2 {
  const b = boundsFor(-1);
  let pos = start;
  for (let t = 0; t < seconds; t += MAX_DT) pos = stepHero(pos, dir, running, MAX_DT, b);
  return pos;
}

describe('walkLogic', () => {
  it('places chambers along -z', () => {
    expect(chamberZ(0)).toBe(0);
    expect(chamberZ(2)).toBe(-6.2);
  });

  it('walks and runs about their speeds in one second', () => {
    const walked = walk({ x: 0, z: 6 }, { x: 0, z: -1 }, false, 1);
    expect(6 - walked.z).toBeCloseTo(WALK_SPEED, 5);
    const ran = walk({ x: 0, z: 6 }, { x: 0, z: -1 }, true, 1);
    expect(6 - ran.z).toBeCloseTo(RUN_SPEED, 5);
  });

  it('does not move faster on a diagonal', () => {
    const b = boundsFor(-1);
    const straight = stepHero({ x: 0, z: 3 }, { x: 0, z: -1 }, false, MAX_DT, b);
    const diagonal = stepHero({ x: 0, z: 3 }, { x: 1, z: -1 }, false, MAX_DT, b);
    expect(Math.hypot(diagonal.x, diagonal.z - 3)).toBeCloseTo(
      Math.hypot(straight.x, straight.z - 3),
      6,
    );
  });

  it('clamps a huge frame time', () => {
    const b = boundsFor(-1);
    const moved = stepHero({ x: 0, z: 6 }, { x: 0, z: -1 }, true, 2, b);
    expect(6 - moved.z).toBeLessThanOrEqual(MAX_DT * RUN_SPEED + 1e-9);
  });

  it('never leaves the bounds', () => {
    const b = boundsFor(-1);
    const dirs: Vec2[] = [
      { x: 0, z: -1 },
      { x: 1, z: 0 },
      { x: -1, z: 0 },
      { x: 0, z: 1 },
      { x: 1, z: 1 },
    ];
    let pos: Vec2 = { x: 0, z: 3 };
    for (const dir of dirs) {
      for (let i = 0; i < 100; i++) {
        pos = stepHero(pos, dir, true, MAX_DT, b);
        expect(pos.x).toBeGreaterThanOrEqual(b.minX);
        expect(pos.x).toBeLessThanOrEqual(b.maxX);
        expect(pos.z).toBeGreaterThanOrEqual(b.minZ);
        expect(pos.z).toBeLessThanOrEqual(b.maxZ);
      }
    }
  });

  it('stops off-centre at the wall line and lets a centred hero through', () => {
    const b = boundsFor(-1);
    let pos: Vec2 = { x: 1.0, z: 2.0 };
    for (let i = 0; i < 100; i++) pos = stepHero(pos, { x: 0, z: -1 }, true, MAX_DT, b);
    expect(pos.z).toBeCloseTo(b.doorZ + 0.15, 6);
    expect(pos.x).toBeCloseTo(1.0, 6);

    let centred: Vec2 = { x: 0, z: 2.0 };
    for (let i = 0; i < 100; i++) centred = stepHero(centred, { x: 0, z: -1 }, true, MAX_DT, b);
    expect(centred.z).toBeLessThan(b.doorZ);
  });

  it('detects door crossings one way only', () => {
    const b = boundsFor(-1);
    expect(doorCrossed({ x: 0, z: b.doorZ + 0.1 }, { x: 0, z: b.doorZ - 0.1 }, b)).toBe(true);
    expect(doorCrossed({ x: 0, z: b.doorZ - 0.1 }, { x: 0, z: b.doorZ + 0.1 }, b)).toBe(false);
    expect(
      doorCrossed({ x: DOOR_HALF + 0.2, z: b.doorZ + 0.1 }, { x: DOOR_HALF + 0.2, z: b.doorZ - 0.1 }, b),
    ).toBe(false);
  });

  it('spreads search points in front of the back wall', () => {
    const points = searchPoints(1, 3);
    expect(points).toHaveLength(3);
    for (const p of points) expect(p.z).toBeCloseTo(chamberZ(1) - 1.0, 6);
    expect(points[0].x).toBeLessThan(points[1].x);
    expect(points[1].x).toBeLessThan(points[2].x);
  });

  it('finds the nearest point within reach', () => {
    const points: Vec2[] = [
      { x: 0, z: 0 },
      { x: 2, z: 0 },
    ];
    expect(nearestPoint({ x: 0.4, z: 0 }, points, REACH)).toBe(0);
    expect(nearestPoint({ x: 0.4, z: 0 }, points, 0.1)).toBe(-1);
    expect(nearestPoint({ x: 1.9, z: 0.2 }, points, REACH)).toBe(1);
  });
});

describe('rotateDir', () => {
  it('leaves input unchanged when the camera is straight behind', () => {
    const d = rotateDir({ x: 0.5, z: -1 }, 0);
    expect(d.x).toBeCloseTo(0.5);
    expect(d.z).toBeCloseTo(-1);
  });

  it('walks away from the camera when the camera is on the +x side', () => {
    const d = rotateDir({ x: 0, z: -1 }, Math.PI / 2);
    expect(d.x).toBeCloseTo(-1);
    expect(d.z).toBeCloseTo(0);
  });

  it('keeps the length of the direction', () => {
    const d = rotateDir({ x: 1, z: -1 }, 0.7);
    expect(Math.hypot(d.x, d.z)).toBeCloseTo(Math.SQRT2);
  });
});

describe('snapHeading', () => {
  const deg = (d: number): number => (d * Math.PI) / 180;

  it('snaps any angle to the nearest 45 degrees', () => {
    expect(snapHeading(deg(10))).toBeCloseTo(0);
    expect(snapHeading(deg(23))).toBeCloseTo(deg(45));
    expect(snapHeading(deg(60))).toBeCloseTo(deg(45));
    expect(snapHeading(deg(80))).toBeCloseTo(deg(90));
    expect(snapHeading(deg(-100))).toBeCloseTo(deg(-90));
    expect(snapHeading(deg(-170))).toBeCloseTo(deg(-180));
  });

  it('only ever returns multiples of 45 degrees', () => {
    for (let d = -360; d <= 360; d += 7) {
      const eighths = snapHeading(deg(d)) / (Math.PI / 4);
      expect(Math.abs(eighths - Math.round(eighths))).toBeLessThan(1e-9);
    }
  });
});
