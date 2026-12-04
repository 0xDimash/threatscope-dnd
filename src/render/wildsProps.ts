import * as THREE from 'three';
import { PALETTE } from './palette';
import { buildVoxelModel } from './voxel';
import type { PropKind } from '../world/gen';

/** One shared single-letter palette for every prop (voxel = 0.1 unit). */
export const WILD_PALETTE: Record<string, number> = {
  t: PALETTE.brown, // trunk
  L: 0x2f8f4e, // leaves
  l: 0x5fd06a, // light leaves
  P: 0x1d5c38, // pine
  s: 0x8a8f98, // stone
  S: 0x52565f, // dark stone
  m: 0x5a7d3a, // moss
  f: 0xff8c1a, // fire (glow)
  r: 0x8b3a2f, // roof
  w: 0x8a6a3a, // wood
};

export const WILD_GLOW = 'f';

/** Fills a w*d*h box of voxels, layers bottom to top, from a cell -> colour-key function. */
function boxGrid(w: number, d: number, h: number, fill: (x: number, y: number, z: number) => string): string[][] {
  const grid: string[][] = [];
  for (let y = 0; y < h; y++) {
    const layer: string[] = [];
    for (let z = 0; z < d; z++) {
      let row = '';
      for (let x = 0; x < w; x++) row += fill(x, y, z);
      layer.push(row);
    }
    grid.push(layer);
  }
  return grid;
}

const GRIDS: Record<PropKind, string[][]> = {
  tree: boxGrid(9, 9, 17, (x, y, z) => {
    if (y <= 6 && Math.abs(x - 4) <= 1 && Math.abs(z - 4) <= 1) return 't'; // 3x3 trunk
    const dist = (x - 4) ** 2 + (y - 11) ** 2 + (z - 4) ** 2; // round canopy, radius 4
    if (dist <= 16) return y >= 13 ? 'l' : 'L';
    return '.';
  }),
  pine: boxGrid(13, 13, 25, (x, y, z) => {
    if (y <= 1 && Math.abs(x - 6) <= 1 && Math.abs(z - 6) <= 1) return 't';
    const r = 6 * (1 - (y - 2) / 22); // cone tapering to a point
    if (y >= 2 && Math.hypot(x - 6, z - 6) <= r) return 'P';
    return '.';
  }),
  rock: boxGrid(5, 5, 5, (x, y, z) => {
    const d = (x - 2) ** 2 + (z - 2) ** 2 + (y - 2) ** 2;
    if (d > 6) return '.';
    if (y === 4) return 'm'; // mossy top
    return y <= 1 ? 'S' : 's';
  }),
  ruin: boxGrid(9, 9, 12, (x, y, z) => {
    const pillar = (x === 1 || x === 2 || x === 6 || x === 7) && (z === 1 || z === 2 || z === 6 || z === 7);
    if (pillar) return y >= 9 ? 'm' : 's';
    if ((x === 1 || x === 7 || z === 1 || z === 7) && y <= 3) return 's'; // low walls
    return '.';
  }),
  campfire: boxGrid(5, 5, 4, (x, y, z) => {
    if (y === 0) return Math.abs(x - 2) <= 1 && Math.abs(z - 2) <= 1 ? 'w' : '.';
    if (y === 1 && Math.abs(x - 2) <= 1 && Math.abs(z - 2) <= 1) return 'f';
    if (y >= 2 && x === 2 && z === 2) return 'f';
    return '.';
  }),
  hut: boxGrid(17, 17, 17, (x, y, z) => {
    const wall = x === 0 || x === 16 || z === 0 || z === 16;
    const door = z === 16 && x >= 7 && x <= 9 && y <= 4;
    if (y <= 7) return wall && !door ? 'w' : '.';
    const r = 8 - (y - 8); // pyramid roof
    return Math.abs(x - 8) <= r && Math.abs(z - 8) <= r ? 'r' : '.';
  }),
};

/** The voxel grid of a prop kind, layers bottom to top (same layout as `buildVoxelModel`). */
export function propGrid(kind: PropKind): string[][] {
  return GRIDS[kind];
}

/** Number of solid voxels in a prop. */
export function voxelCount(kind: PropKind): number {
  return propGrid(kind).reduce((n, layer) => n + layer.reduce((m, row) => m + row.replace(/[. ]/g, '').length, 0), 0);
}

// ---- gate -------------------------------------------------------------------------------

const GATE_PALETTE: Record<string, number> = {
  s: PALETTE.steel, // stone
  t: PALETTE.teal, // glowing teal inside the arch
  b: PALETTE.teal, // emissive beacon
};
const GATE_GLOW = 'tb';

/**
 * A stone arch about 2.2 units tall with a glowing teal interior, and an emissive beacon
 * pillar about 8 units tall rising above it. Own palette, own geometry via `buildVoxelModel`.
 */
export function buildGate(): THREE.Group {
  const W = 16;
  const archTop = 21; // 2.2 units
  const openTop = 17;
  const grid = boxGrid(W, 3, archTop + 1 + 80, (x, y, z) => {
    if (y > archTop && x >= 7 && x <= 8 && z === 1) return 'b'; // beacon pillar
    if (y <= openTop && x > 2 && x < W - 3 && z === 1) return 't'; // glowing doorway
    if (y <= archTop && (x <= 2 || x >= W - 3)) return 's'; // side pillars
    if (y > openTop && y <= archTop) return 's'; // lintel
    return '.';
  });
  return buildVoxelModel(grid, GATE_PALETTE, GATE_GLOW);
}
