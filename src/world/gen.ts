/** Pure, seeded world generation for the open world. No Three.js, no DOM. */
import type { Vec2 } from '../render/walkLogic';

export type { Vec2 };

export const CHUNK_SIZE = 12;
/** The hero enters the dungeon when this close to the gate. */
export const GATE_TRIGGER = 1.0;
/** Generated props stay this far from the gate. */
export const GATE_KEEP_OUT = 3.5;
export const SPAWN: Vec2 = { x: 0, z: 1.5 };
export const NPC_POS: Vec2 = { x: 2.5, z: -2 };

export type PropKind = 'tree' | 'pine' | 'rock' | 'ruin' | 'campfire' | 'hut' | 'signpost' | 'stone' | 'flowers';

export interface Prop {
  kind: PropKind;
  x: number;
  z: number;
  rot: number;
  scale: number;
  radius: number;
}

export interface ChunkContent {
  cx: number;
  cz: number;
  tint: 0 | 1 | 2;
  props: Prop[];
}

export interface ChunkOpts {
  density?: number;
  keepOut?: Array<{ x: number; z: number; r: number }>;
}

const RADIUS: Record<PropKind, number> = {
  tree: 0.35,
  pine: 0.3,
  rock: 0.3,
  ruin: 0.55,
  campfire: 0.3,
  hut: 1.0,
  signpost: 0.35,
  stone: 0.3,
  flowers: 0.25,
};

const WEIGHTS: Array<[PropKind, number]> = [
  ['tree', 40],
  ['pine', 18],
  ['rock', 16],
  ['ruin', 5],
  ['campfire', 2],
  ['signpost', 7],
  ['stone', 6],
  ['flowers', 6],
];

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mixes a seed and two integers into one unsigned 32-bit number. */
export function hash3(seed: number, a: number, b: number): number {
  let h = (seed | 0) ^ Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export const chunkKey = (cx: number, cz: number): string => `${cx},${cz}`;

export function parseKey(key: string): { cx: number; cz: number } {
  const [cx, cz] = key.split(',').map(Number);
  return { cx, cz };
}

/** Chunk (0,0) is centred on the origin and spans -6 to 6. */
export function chunkOf(x: number, z: number): { cx: number; cz: number } {
  return { cx: Math.floor(x / CHUNK_SIZE + 0.5), cz: Math.floor(z / CHUNK_SIZE + 0.5) };
}

export function chunkCentre(cx: number, cz: number): Vec2 {
  return { x: cx * CHUNK_SIZE, z: cz * CHUNK_SIZE };
}

const prop = (kind: PropKind, x: number, z: number, rot = 0, scale = 1): Prop => ({
  kind,
  x,
  z,
  rot,
  scale,
  radius: RADIUS[kind] * scale,
});

/** The village is hand-placed and the same for every seed. */
const VILLAGE: Prop[] = [
  prop('campfire', 0, -1),
  prop('hut', -4, -3, 0.4),
  prop('hut', 4.5, -4.5, -0.3),
  prop('rock', -2.5, 3.5, 1.1),
  prop('rock', 3.5, 3, 2.2),
  prop('rock', -4.5, 0.5, 0.5),
];

function pickKind(r: number): PropKind {
  const total = WEIGHTS.reduce((s, [, w]) => s + w, 0);
  let n = r * total;
  for (const [kind, w] of WEIGHTS) {
    if (n < w) return kind;
    n -= w;
  }
  return 'tree';
}

/** Deterministic landmark: every so often a chunk gets a ring of stones or a small ruin pair. */
function landmarkProps(seed: number, cx: number, cz: number, keepOut: ChunkOpts['keepOut'] = []): Prop[] {
  const h = hash3(seed, cx * 31 + 11, cz * 17 + 7);
  const kind: PropKind | null = h % 9 === 0 ? 'stone' : h % 17 === 0 ? 'ruin' : null;
  if (!kind) return [];
  const rng = mulberry32(h);
  const centre = chunkCentre(cx, cz);
  const ox = (rng() - 0.5) * 5;
  const oz = (rng() - 0.5) * 5;
  const rot = rng() * Math.PI * 2;
  const pieces: Prop[] = [];
  if (kind === 'stone') {
    for (let i = 0; i < 5; i++) {
      const a = rot + (i / 5) * Math.PI * 2;
      pieces.push(prop('stone', centre.x + ox + Math.sin(a) * 2.6, centre.z + oz + Math.cos(a) * 2.6, rng() * Math.PI * 2, 0.9 + rng() * 0.3));
    }
  } else {
    for (let i = 0; i < 2; i++) {
      const a = rot + i * Math.PI;
      pieces.push(prop('ruin', centre.x + ox + Math.sin(a) * 0.9, centre.z + oz + Math.cos(a) * 0.9, rng() * Math.PI * 2, 0.9 + rng() * 0.25));
    }
  }
  const clear = pieces.every((p) => keepOut.every((k) => Math.hypot(p.x - k.x, p.z - k.z) >= k.r + p.radius));
  return clear ? pieces : [];
}

export function chunkContent(seed: number, cx: number, cz: number, opts: ChunkOpts = {}): ChunkContent {
  if (cx === 0 && cz === 0) return { cx, cz, tint: 0, props: VILLAGE.map((p) => ({ ...p })) };

  const density = opts.density ?? 1;
  const keepOut = opts.keepOut ?? [];
  const rng = mulberry32(hash3(seed, cx, cz));
  const tint = (hash3(seed, cx * 7 + 1, cz * 13 + 5) % 3) as 0 | 1 | 2;
  const centre = chunkCentre(cx, cz);
  const wanted = Math.round(density * (6 + Math.floor(rng() * 7)));
  const props: Prop[] = density > 0 ? landmarkProps(seed, cx, cz, keepOut) : [];

  for (let i = 0; i < wanted; i++) {
    const kind = pickKind(rng());
    const rot = rng() * Math.PI * 2;
    const tall = kind === 'tree' || kind === 'pine';
    const scale = tall ? 0.8 + rng() * 0.6 : 0.85 + rng() * 0.3;
    const radius = RADIUS[kind] * scale;
    for (let attempt = 0; attempt < 20; attempt++) {
      const x = centre.x + (rng() - 0.5) * (CHUNK_SIZE - 2 * radius);
      const z = centre.z + (rng() - 0.5) * (CHUNK_SIZE - 2 * radius);
      const blocked =
        keepOut.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + radius) ||
        props.some((p) => Math.hypot(x - p.x, z - p.z) < p.radius + radius + 0.1);
      if (blocked) continue;
      props.push({ kind, x, z, rot, scale, radius });
      break;
    }
  }
  return { cx, cz, tint, props };
}

/** A point 40 to 60 units from `origin` in a seeded direction. */
export function gatePlacement(seed: number, origin: Vec2, min = 40, max = 60): Vec2 {
  const rng = mulberry32(hash3(seed, 7, 13));
  const angle = rng() * Math.PI * 2;
  const d = min + rng() * (max - min);
  return { x: origin.x + Math.sin(angle) * d, z: origin.z + Math.cos(angle) * d };
}

/** Where the hero stands when coming out of the dungeon: beside the gate, toward the village. */
export function exitPoint(gate: Vec2, village: Vec2 = { x: 0, z: 0 }): Vec2 {
  const dx = village.x - gate.x;
  const dz = village.z - gate.z;
  const len = Math.hypot(dx, dz) || 1;
  const reach = GATE_TRIGGER + 1.5;
  return { x: gate.x + (dx / len) * reach, z: gate.z + (dz / len) * reach };
}
