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
      layers.push(isFront && faceRows ? faceRows[y] : row);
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

/** A copy of the sprite with one leg lifted by one voxel (a step). null keeps both legs down. */
export function poseRows(rows: string[], lift: 'left' | 'right' | null): string[] {
  if (!lift) return [...rows];
  const grid = rows.map((r) => [...r]);
  const mid = Math.floor(rows[0].length / 2);
  const legStart = rows.length - LEG_ROWS;
  for (let y = legStart; y < rows.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      const ch = grid[y][x];
      if (!LEG_KEYS.includes(ch) || x === mid) continue;
      if ((x < mid) !== (lift === 'left')) continue;
      if (grid[y - 1][x] === '.') grid[y - 1][x] = ch;
      grid[y][x] = '.';
    }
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
    idle: buildModel(poseDef(def, null)),
    stepL: buildModel(poseDef(def, 'left')),
    stepR: buildModel(poseDef(def, 'right')),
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
export const FRAME_TIME = 0.13;
/** Lean of the body on a step, in radians. */
export const LEAN = 0.09;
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
  // the body hops on the passing frames and leans toward the planted foot on the steps
  const lean = pose.frame === 'stepL' ? LEAN : pose.frame === 'stepR' ? -LEAN : 0;
  group.children.forEach((c) => {
    c.position.y = pose.lift * 0.1;
    c.rotation.z = lean;
  });
}
