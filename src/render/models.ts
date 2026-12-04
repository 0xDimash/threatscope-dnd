import * as THREE from 'three';
import { buildVoxelModel } from './voxel';
import { HAIR_COLORS, OUTFIT_COLORS, PALETTE, SKIN_TONES } from './palette';

import type { HeroLook } from '../core/hero';
import type { HeroClass } from '../core/types';

export type { HeroClass, HeroLook };

export interface ModelDef {
  /** Front view, top row first. Extruded `depth` layers toward the back. */
  sprite: string[];
  /** Optional replacement for the front layer only (eyes and details). */
  face?: string[];
  depth: number;
  /** Colour keys that are only one voxel thick: they fill the middle layer and nothing else (a staff). */
  thin?: string;
  palette: Record<string, number>;
  glow: string;
}

/** Turns a front sprite into grid[layer bottom to top][row front-last]. */
export function toGrid(def: ModelDef): string[][] {
  const width = def.sprite[0].length;
  for (const r of [...def.sprite, ...(def.face ?? [])]) {
    if (r.length !== width) throw new Error(`sprite row '${r}' is not ${width} wide`);
  }
  const rows = [...def.sprite].reverse(); // bottom to top
  const faceRows = def.face ? [...def.face].reverse() : null;
  return rows.map((row, y) => {
    const layers: string[] = [];
    for (let z = 0; z < def.depth; z++) {
      const isFront = z === def.depth - 1;
      let r = isFront && faceRows ? faceRows[y] : row;
      if (def.thin && z !== Math.floor((def.depth - 1) / 2)) {
        r = [...r].map((ch) => (def.thin?.includes(ch) ? '.' : ch)).join('');
      }
      layers.push(r);
    }
    return layers;
  });
}

export function buildModel(def: ModelDef): THREE.Group {
  return buildVoxelModel(toGrid(def), def.palette, def.glow);
}

const HERO_BASE = {
  s: SKIN_TONES[0],
  h: HAIR_COLORS[0],
  c: OUTFIT_COLORS[0],
  d: PALETTE.dark,
  m: PALETTE.steel,
  g: PALETTE.amber,
  e: PALETTE.teal,
  a: PALETTE.amber,
  o: PALETTE.teal,
  p: PALETTE.brown,
};

export const HERO_MODELS: Record<HeroClass, ModelDef> = {
  guardian: {
    depth: 3,
    glow: 'e',
    palette: HERO_BASE,
    sprite: [
      '..mmmmm..',
      '.mmmmmmm.',
      '.mmsssmm.',
      '..msssm..',
      '...sss...',
      '.mmcccmm.',
      'gggcccccs',
      'gggcccccs',
      '.ggcccc..',
      '...ddd...',
      '...d.d...',
      '...d.d...',
      '..mm.mm..',
    ],
    face: [
      '..mmmmm..',
      '.mmmmmmm.',
      '.mmsssmm.',
      '..mesem..',
      '...sss...',
      '.mmcccmm.',
      'gggcccccs',
      'gggcccccs',
      '.ggcccc..',
      '...ddd...',
      '...d.d...',
      '...d.d...',
      '..mm.mm..',
    ],
  },
  scout: {
    depth: 3,
    glow: 'ea',
    palette: HERO_BASE,
    sprite: [
      '...ccc...',
      '..ccccc..',
      '..cssscc.',
      '..csssc..',
      '...sss...',
      '..ccccc..',
      '.sccccc.a',
      '.sccccc.a',
      '..ccccc.a',
      '..ddddd..',
      '..dd.dd..',
      '..dd.dd..',
      '..mm.mm..',
    ],
    face: [
      '...ccc...',
      '..ccccc..',
      '..cssscc.',
      '..cesec..',
      '...sss...',
      '..ccccc..',
      '.sccccc.a',
      '.sccccc.a',
      '..ccccc.a',
      '..ddddd..',
      '..dd.dd..',
      '..dd.dd..',
      '..mm.mm..',
    ],
  },
  analyst: {
    depth: 3,
    glow: 'eo',
    thin: 'op', // the staff is one voxel thick
    palette: HERO_BASE,
    sprite: [
      '....c....',
      '...ccc...',
      '..ccccc.o',
      '.cccccccp',
      '..hsssh.p',
      '...sss..p',
      '..ccccc.p',
      '.sccccc.p',
      '..ccccc.p',
      '..ccccc.p',
      '..dd.dd.p',
      '..dd.dd.p',
      '..mm.mm.p',
    ],
    face: [
      '....c....',
      '...ccc...',
      '..ccccc.o',
      '.cccccccp',
      '..heseh.p',
      '...sss..p',
      '..ccccc.p',
      '.sccccc.p',
      '..ccccc.p',
      '..ccccc.p',
      '..dd.dd.p',
      '..dd.dd.p',
      '..mm.mm.p',
    ],
  },
};

export const ENEMY_MODELS: Record<
  'phishingBat' | 'ransomwareGolem' | 'passwordGoblin' | 'badHacker',
  ModelDef
> = {
  phishingBat: {
    depth: 2,
    glow: 'x',
    palette: { v: PALETTE.violet, d: PALETTE.dark, x: PALETTE.red, w: PALETTE.white },
    sprite: [
      'v.........v',
      'vv.d...d.vv',
      'vvvdddddvvv',
      'vvvdxdxdvvv',
      '.vvdddddvv.',
      '..vvdwdvv..',
      '...v.d.v...',
    ],
  },
  ransomwareGolem: {
    depth: 4,
    glow: 'xa',
    palette: { g: PALETTE.steel, x: PALETTE.red, a: PALETTE.amber, d: PALETTE.dark },
    sprite: [
      '..ggggg..',
      '.gxgggxg.',
      '.ggggggg.',
      'ggggggggg',
      'gggaaaggg',
      'gggaaaggg',
      'ggggggggg',
      '.ggg.ggg.',
      '.ggg.ggg.',
      '.ddd.ddd.',
    ],
  },
  passwordGoblin: {
    depth: 3,
    glow: 'xa',
    palette: {
      n: PALETTE.green,
      x: PALETTE.red,
      w: PALETTE.white,
      b: PALETTE.brown,
      a: PALETTE.amber,
      d: PALETTE.dark,
    },
    sprite: [
      'n..nnn..n',
      'nnnnnnnnn',
      '.nnxnxnn.',
      '..nnnnn..',
      '...nwn...',
      '.bbbbbbb.',
      'nbbbbbbaa',
      '.bbbbbb.a',
      '..dd.dd..',
      '..dd.dd..',
    ],
  },
  badHacker: {
    depth: 4,
    glow: 'xt',
    palette: { v: PALETTE.violet, d: PALETTE.dark, x: PALETTE.red, t: PALETTE.teal },
    sprite: [
      '...vvvvv...',
      '..vdddddv..',
      '.vdddddddv.',
      '.vddxdxddv.',
      '.vdddddddv.',
      '..vdddddv..',
      'vvdddddddvv',
      'vdddddddddv',
      'vddtttttddv',
      'vddtttttddv',
      '.ddddddddd.',
      '..ddd.ddd..',
      '..ddd.ddd..',
      '..vvv.vvv..',
    ],
  },
};

/** The village scribe: a hooded, robed figure reading a glowing book. */
export const NPC_MODEL: ModelDef = {
  depth: 3,
  glow: 'e',
  palette: {
    r: PALETTE.violet,
    d: PALETTE.dark,
    s: SKIN_TONES[0],
    e: PALETTE.teal,
    b: 0xd9c9a0,
  },
  sprite: [
    '..rrrrr..',
    '.rrrrrrr.',
    '.rrdddrr.',
    '.rdsssdr.',
    '.rdsesdr.',
    '.rdsssdr.',
    '.rrrrrrr.',
    'rrrrrrrrr',
    'rrrrrrrrr',
    'rrrbbbrrr',
    '.rrrrrrr.',
    '.rrrrrrr.',
    '..rr.rr..',
  ],
};

/** Recolours the skin (s), hair (h) and outfit (c) voxels of a built hero. */
export function applyLook(group: THREE.Group, look: HeroLook): void {
  // A small number is an index into the palette; a large one is a raw 0xRRGGBB colour.
  const pick = (list: number[], i: number): number =>
    i > 0xffff ? i : list[((i % list.length) + list.length) % list.length];
  const slots: Record<string, number> = {
    s: pick(SKIN_TONES, look.skin),
    h: pick(HAIR_COLORS, look.hair),
    c: pick(OUTFIT_COLORS, look.color),
  };
  group.traverse((o) => {
    if (!(o instanceof THREE.InstancedMesh)) return;
    const color = slots[o.userData.key as string];
    if (color === undefined) return;
    const mat = o.material as THREE.MeshStandardMaterial;
    mat.color.setHex(color);
  });
}

// ---- walking frames ---------------------------------------------------------------------

/** The last rows of every hero sprite are the legs (the belt ends above them). */
export const LEG_ROWS = 3;
/** Only these colour keys belong to a leg; anything else in those rows (a staff) stays put. */
const LEG_KEYS = 'dm';

export type WalkFrameName = 'idle' | 'stepL' | 'stepR';

/**
 * A copy of the sprite posed for a step. Every voxel that moves, moves by whole voxels:
 * the lifted leg goes up one, the hand on the same side goes down one and the other hand up one,
 * and everything above the legs leans one column toward the planted foot.
 * Rows are padded by one empty column on each side so a leaning body keeps its voxels.
 * `null` returns the sprite untouched (the standing pose).
 */
export function poseRows(rows: string[], step: 'left' | 'right' | null): string[] {
  if (!step) return [...rows];
  const w = rows[0].length;
  const grid = rows.map((r) => ['.', ...r, '.']);
  const mid = Math.floor(w / 2) + 1;
  const legStart = rows.length - LEG_ROWS;
  const sideOf = (x: number): 'left' | 'right' => (x < mid ? 'left' : 'right');

  // 1. the lifted leg moves up one voxel (its foot row becomes free)
  for (let y = legStart; y < rows.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      const ch = grid[y][x];
      if (!LEG_KEYS.includes(ch) || x === mid || sideOf(x) !== step) continue;
      if (grid[y - 1][x] === '.') grid[y - 1][x] = ch;
      grid[y][x] = '.';
    }
  }

  // 2. hands swing: the hand on the lifted side drops one voxel, the other rises one
  const handRows = [Math.max(0, legStart - 5), legStart - 1];
  const hands: Array<[number, number]> = [];
  for (let y = handRows[0]; y <= handRows[1]; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      if (grid[y][x] !== 's') continue;
      if (x > 2 && x < grid[y].length - 3) continue; // skin in the middle is the face
      hands.push([y, x]);
    }
  }
  // move the lower ones first when going down and the upper ones first when going up, so none collide
  for (const down of [true, false]) {
    const side = down ? step : step === 'left' ? 'right' : 'left';
    const mine = hands.filter(([, x]) => sideOf(x) === side).sort((p, q) => (down ? q[0] - p[0] : p[0] - q[0]));
    for (const [y, x] of mine) {
      const ty = y + (down ? 1 : -1);
      if (ty < 0 || ty >= legStart || grid[ty][x] !== '.') continue;
      grid[ty][x] = 's';
      grid[y][x] = '.';
    }
  }

  // 3. the upper body leans one column toward the planted foot
  const dx = step === 'left' ? 1 : -1;
  for (let y = 0; y < legStart; y++) {
    const row = grid[y];
    const moved = row.map(() => '.');
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '.') continue;
      const nx = x + dx;
      if (nx >= 0 && nx < row.length) moved[nx] = row[x];
    }
    grid[y] = moved;
  }
  return grid.map((r) => r.join(''));
}

function poseDef(def: ModelDef, lift: 'left' | 'right' | null): ModelDef {
  return {
    ...def,
    sprite: poseRows(def.sprite, lift),
    face: def.face ? poseRows(def.face, lift) : undefined,
  };
}

/**
 * Front and back movement of a step, on a grid made by `toGrid(poseDef(...))` (already padded one
 * column per side). The lifted leg and the opposite hand swing forward (+z), the planted leg and
 * the hand on the lifted side swing back. The grid gets one empty row of padding at the front and
 * at the back so the swing keeps every voxel.
 */
export function swingGrid(grid: string[][], step: 'left' | 'right'): string[][] {
  const width = grid[0][0].length;
  const mid = Math.floor((width - 2) / 2) + 1;
  const empty = '.'.repeat(width);
  const sideOf = (x: number): 'left' | 'right' => (x < mid ? 'left' : 'right');

  return grid.map((layer, y) => {
    const out = [empty, ...layer.map(() => empty), empty].map((r) => [...r]);
    const legLayer = y < LEG_ROWS;
    const handLayer = y >= LEG_ROWS && y <= LEG_ROWS + 4;
    layer.forEach((row, z) => {
      [...row].forEach((ch, x) => {
        if (ch === '.') return;
        let dz = 0;
        if (legLayer && LEG_KEYS.includes(ch) && x !== mid) dz = sideOf(x) === step ? 1 : -1;
        else if (handLayer && ch === 's' && (x <= 2 || x >= width - 3)) dz = sideOf(x) === step ? -1 : 1;
        const nz = z + 1 + dz;
        if (out[nz][x] === '.') out[nz][x] = ch;
      });
    });
    return out.map((r) => r.join(''));
  });
}

/** The voxel model of one pose (null = standing). */
export function buildPosed(def: ModelDef, step: 'left' | 'right' | null): THREE.Group {
  const grid = toGrid(poseDef(def, step));
  return buildVoxelModel(step ? swingGrid(grid, step) : grid, def.palette, def.glow);
}

export interface WalkRig {
  frames: Record<WalkFrameName, THREE.Group>;
  /** seconds spent walking since the last stop */
  time: number;
  current: WalkFrameName;
}

/**
 * A hero made of three voxel poses: standing, left foot up, right foot up. The walk swaps
 * between them (see `walkFrame`), a stop goes back to standing. The voxels are those of
 * `HERO_MODELS[cls]`, so `applyLook` recolours every pose.
 */
export function buildRiggedHero(cls: HeroClass): THREE.Group {
  const def = HERO_MODELS[cls];
  const root = new THREE.Group();
  const frames: Record<WalkFrameName, THREE.Group> = {
    idle: buildPosed(def, null),
    stepL: buildPosed(def, 'left'),
    stepR: buildPosed(def, 'right'),
  };
  for (const [name, g] of Object.entries(frames)) {
    g.visible = name === 'idle';
    root.add(g);
  }
  const rig: WalkRig = { frames, time: 0, current: 'idle' };
  root.userData.rig = rig;
  return root;
}

/** Seconds each walk frame stays on screen. */
export const FRAME_TIME = 0.14;
/** How far the whole body rises on the passing frames, in voxels. */
export const BOB_VOXELS = 1;

const CYCLE: Array<{ frame: WalkFrameName; lift: number }> = [
  { frame: 'stepL', lift: 0 },
  { frame: 'idle', lift: BOB_VOXELS },
  { frame: 'stepR', lift: 0 },
  { frame: 'idle', lift: BOB_VOXELS },
];

/** Which pose to show after `time` seconds of walking, and how many voxels the body is lifted. */
export function walkFrame(time: number): { frame: WalkFrameName; lift: number } {
  const i = Math.floor(Math.max(0, time) / FRAME_TIME) % CYCLE.length;
  return CYCLE[i];
}

/** Call every frame. Walking steps through the poses; stopping shows the standing pose. */
export function updateWalkRig(group: THREE.Group, dt: number, walking: boolean): void {
  const rig = group.userData.rig as WalkRig | undefined;
  if (!rig) return;
  const pose = walking ? walkFrame((rig.time += Math.min(dt, 0.05))) : { frame: 'idle' as const, lift: 0 };
  if (!walking) rig.time = 0;
  if (pose.frame !== rig.current) {
    rig.frames[rig.current].visible = false;
    rig.frames[pose.frame].visible = true;
    rig.current = pose.frame;
  }
  // the body hops one voxel on the passing frames
  group.children.forEach((c) => (c.position.y = pose.lift * 0.1));
}
