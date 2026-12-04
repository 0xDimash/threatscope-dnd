/** Pure walking maths for the walkable castle. No Three.js, no DOM. */

export interface Vec2 {
  x: number;
  z: number;
}

export interface Bounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  doorZ: number;
}

export const ROOM_HALF_D = 1.5;
/** Distance between chamber centres along -z. */
export const CHAMBER_STEP = 3.1;
export const HALF_W = 1.8;
export const DOOR_HALF = 0.35;
export const WALK_SPEED = 1.6;
export const RUN_SPEED = 2.8;
export const REACH = 0.6;
/** Frame times above this are clamped so a background tab cannot teleport the hero. */
export const MAX_DT = 0.05;

const WALL_PAD = 0.15;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/** Centre z of chamber `index`. Chamber 0 is at 0; later ones go toward -z. */
export function chamberZ(index: number): number {
  return index === 0 ? 0 : -index * CHAMBER_STEP;
}

/** Walkable box for a chamber, or for the courtyard when `index` is -1. */
export function boundsFor(index: number): Bounds {
  if (index < 0) {
    return { minX: -3.5, maxX: 3.5, minZ: ROOM_HALF_D - 0.6, maxZ: 6.5, doorZ: ROOM_HALF_D };
  }
  const z = chamberZ(index);
  const doorZ = z - ROOM_HALF_D;
  return {
    minX: -HALF_W,
    maxX: HALF_W,
    minZ: doorZ - 0.6,
    maxZ: z + ROOM_HALF_D - 0.1,
    doorZ,
  };
}

/** One movement step. `dir` is normalised here, so diagonals are not faster. */
export function stepHero(
  pos: Vec2,
  dir: Vec2,
  running: boolean,
  dt: number,
  b: Bounds,
): Vec2 {
  const len = Math.hypot(dir.x, dir.z);
  if (len === 0) return { x: pos.x, z: pos.z };

  const step = (running ? RUN_SPEED : WALK_SPEED) * clamp(dt, 0, MAX_DT);
  let x = clamp(pos.x + (dir.x / len) * step, b.minX, b.maxX);
  let z = clamp(pos.z + (dir.z / len) * step, b.minZ, b.maxZ);

  // The back wall is solid except for the doorway: line up with it or stop at it.
  if (z < b.doorZ + WALL_PAD) {
    if (pos.z >= b.doorZ + WALL_PAD && Math.abs(x) > DOOR_HALF) z = b.doorZ + WALL_PAD;
    else x = clamp(x, -DOOR_HALF, DOOR_HALF);
    z = clamp(z, b.minZ, b.maxZ);
  }

  return { x, z };
}

/** True when this step passed through the doorway toward -z, on the centre line. */
export function doorCrossed(prev: Vec2, next: Vec2, b: Bounds): boolean {
  return prev.z > b.doorZ && next.z <= b.doorZ && Math.abs(next.x) <= DOOR_HALF;
}

/** `count` search points spread on x in front of the back wall of a chamber. */
export function searchPoints(index: number, count: number): Vec2[] {
  const z = chamberZ(index) - ROOM_HALF_D + 0.5;
  const points: Vec2[] = [];
  for (let i = 0; i < count; i++) {
    points.push({ x: (i - (count - 1) / 2) * 0.9, z });
  }
  return points;
}

/** Index of the closest point within `reach`, or -1 when none is near enough. */
export function nearestPoint(pos: Vec2, points: Vec2[], reach: number): number {
  let best = -1;
  let bestDist = reach;
  points.forEach((p, i) => {
    const d = Math.hypot(p.x - pos.x, p.z - pos.z);
    if (d <= bestDist) {
      best = i;
      bestDist = d;
    }
  });
  return best;
}

/**
 * Turns keyboard input (x: right, z: -1 for forward) into a world direction for a camera that
 * sits behind the hero at angle `yaw` around the vertical axis (0 = straight behind, along +z).
 */
export function rotateDir(dir: Vec2, yaw: number): Vec2 {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: dir.x * c + dir.z * s, z: -dir.x * s + dir.z * c };
}

/** The hero faces only the eight compass directions: a heading snaps to the nearest 45 degrees. */
export function snapHeading(heading: number): number {
  const step = Math.PI / 4;
  const snapped = Math.round(heading / step) * step;
  return snapped === 0 ? 0 : snapped;
}

// ---- open ground (the wilds) ----------------------------------------------------------

/** A circle the hero cannot walk into: a tree, rock, hut or the NPC. */
export interface Blocker {
  x: number;
  z: number;
  r: number;
}

export const HERO_RADIUS = 0.25;

/**
 * One movement step on open ground. The hero slides along blockers instead of sticking to them.
 * A hero who somehow starts inside a blocker may still walk out of it, but never deeper in.
 */
export function stepOpen(
  pos: Vec2,
  dir: Vec2,
  running: boolean,
  dt: number,
  blockers: readonly Blocker[],
): Vec2 {
  const len = Math.hypot(dir.x, dir.z);
  if (len === 0) return { x: pos.x, z: pos.z };

  const step = (running ? RUN_SPEED : WALK_SPEED) * clamp(dt, 0, MAX_DT);
  const dx = (dir.x / len) * step;
  const dz = (dir.z / len) * step;

  const free = (to: Vec2): boolean =>
    blockers.every((b) => {
      const reach = b.r + HERO_RADIUS;
      const next = Math.hypot(to.x - b.x, to.z - b.z);
      if (next >= reach) return true;
      return next >= Math.hypot(pos.x - b.x, pos.z - b.z) - 1e-9;
    });

  const full = { x: pos.x + dx, z: pos.z + dz };
  if (free(full)) return full;
  const alongX = { x: pos.x + dx, z: pos.z };
  if (dx !== 0 && free(alongX)) return alongX;
  const alongZ = { x: pos.x, z: pos.z + dz };
  if (dz !== 0 && free(alongZ)) return alongZ;
  return { x: pos.x, z: pos.z };
}

/**
 * Where a target is on screen, for a compass arrow: the clockwise rotation in radians
 * (0 = straight ahead of the camera, PI/2 = to the right) and the distance.
 */
export function compass(from: Vec2, to: Vec2, yaw: number): { angle: number; dist: number } {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  let angle = Math.atan2(dx, -dz) + yaw;
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle <= -Math.PI) angle += Math.PI * 2;
  return { angle, dist: Math.hypot(dx, dz) };
}
