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

// ---- walking rig ------------------------------------------------------------------------

/** The last rows of every hero sprite are the legs (belt/hips end above them). */
export const LEG_ROWS = 3;
/** Only these colour keys belong to a leg; anything else in those rows (a staff) stays with the body. */
const LEG_KEYS = 'dm';

function splitDef(def: ModelDef): { body: ModelDef; left: ModelDef; right: ModelDef } {
  const width = def.sprite[0].length;
  const mid = Math.floor(width / 2);
  const legStart = def.sprite.length - LEG_ROWS;
  const blank = '.'.repeat(width);

  const cut = (rows: string[], side: 'body' | 'left' | 'right'): string[] =>
    rows.map((row, y) => {
      const isLegRow = y >= legStart;
      if (side === 'body' && !isLegRow) return row;
      return [...row]
        .map((ch, x) => {
          const legVoxel = isLegRow && LEG_KEYS.includes(ch) && x !== mid;
          if (side === 'body') return legVoxel ? '.' : ch;
          if (!legVoxel) return '.';
          return (side === 'left') === (x < mid) ? ch : '.';
        })
        .join('');
    }).map((r) => (r.length === width ? r : blank));

  const make = (side: 'body' | 'left' | 'right'): ModelDef => ({
    ...def,
    sprite: cut(def.sprite, side),
    face: def.face ? cut(def.face, side) : undefined,
  });
  return { body: make('body'), left: make('left'), right: make('right') };
}

export interface WalkRig {
  body: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  /** walk cycle position in radians */
  phase: number;
  /** 0 standing, 1 full stride; eased so starting and stopping look smooth */
  amount: number;
}

/**
 * A hero built from three parts (body, left leg, right leg) so the legs can swing. The voxels are
 * the same as `buildModel(HERO_MODELS[cls])`, only grouped. `applyLook` works on it as before.
 */
export function buildRiggedHero(cls: HeroClass): THREE.Group {
  const def = HERO_MODELS[cls];
  const parts = splitDef(def);
  const root = new THREE.Group();
  const body = buildModel(parts.body);
  const hipY = LEG_ROWS * 0.1;

  const leg = (d: ModelDef): THREE.Group => {
    const pivot = new THREE.Group();
    const mesh = buildModel(d);
    mesh.position.y = -hipY;
    pivot.add(mesh);
    pivot.position.y = hipY;
    return pivot;
  };
  const legL = leg(parts.left);
  const legR = leg(parts.right);
  root.add(body, legL, legR);
  const rig: WalkRig = { body, legL, legR, phase: 0, amount: 0 };
  root.userData.rig = rig;
  return root;
}

const STRIDE = 0.7; // radians of leg swing at full stride
const CYCLE = 9; // radians per second: about two steps per second
const BOB = 0.025; // metres

/** Pure pose for a walk phase and amount: leg angles, body lift and sway. */
export function walkPose(phase: number, amount: number): { legL: number; legR: number; lift: number; sway: number } {
  const s = Math.sin(phase);
  return {
    legL: s * STRIDE * amount,
    legR: -s * STRIDE * amount,
    lift: Math.abs(Math.cos(phase)) * BOB * amount,
    sway: s * 0.05 * amount,
  };
}

/** Advances the walk cycle. Call every frame; `walking` false eases the hero back to standing. */
export function updateWalkRig(group: THREE.Group, dt: number, walking: boolean): void {
  const rig = group.userData.rig as WalkRig | undefined;
  if (!rig) return;
  const step = Math.min(dt, 0.05);
  rig.amount += ((walking ? 1 : 0) - rig.amount) * (1 - Math.exp(-12 * step));
  if (rig.amount < 0.001 && !walking) rig.amount = 0;
  if (walking) rig.phase = (rig.phase + CYCLE * step) % (Math.PI * 2);
  const pose = walkPose(rig.phase, rig.amount);
  rig.legL.rotation.x = pose.legL;
  rig.legR.rotation.x = pose.legR;
  rig.body.position.y = pose.lift;
  rig.body.rotation.z = pose.sway;
}
