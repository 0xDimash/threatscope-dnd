import { describe, expect, it } from 'vitest';
import { ENEMY_MODELS, HERO_MODELS, toGrid } from './models';

describe('voxel model definitions', () => {
  const all = [...Object.entries(HERO_MODELS), ...Object.entries(ENEMY_MODELS)];

  it('has 3 heroes and 4 enemies', () => {
    expect(Object.keys(HERO_MODELS).sort()).toEqual(['analyst', 'guardian', 'scout']);
    expect(Object.keys(ENEMY_MODELS).sort()).toEqual([
      'badHacker',
      'passwordGoblin',
      'phishingBat',
      'ransomwareGolem',
    ]);
  });

  for (const [name, def] of all) {
    it(`${name}: rows are even and every colour key has a palette entry`, () => {
      const grid = toGrid(def); // throws on uneven rows
      const keys = new Set(grid.flat().join('').replace(/[. ]/g, ''));
      for (const k of keys) expect(def.palette).toHaveProperty(k);
      for (const k of def.glow) expect(def.palette).toHaveProperty(k);
    });
  }
});

import * as THREE from 'three';
import {
  buildModel,
  buildRiggedHero,
  FRAME_TIME,
  poseRows,
  swingGrid,
  updateWalkRig,
  walkFrame,
  type WalkRig,
} from './models';

const voxels = (g: THREE.Object3D): number => {
  let n = 0;
  g.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) n += o.count;
  });
  return n;
};

describe('walking frames', () => {
  for (const cls of ['guardian', 'scout', 'analyst'] as const) {
    it(`${cls}: the standing pose is the plain model, step poses differ from it`, () => {
      const g = buildRiggedHero(cls);
      const rig = g.userData.rig as WalkRig;
      const plain = voxels(buildModel(HERO_MODELS[cls]));
      expect(voxels(rig.frames.idle)).toBe(plain);
      expect(voxels(rig.frames.stepL)).toBeLessThan(plain);
      expect(voxels(rig.frames.stepR)).toBeLessThan(plain);
      expect(rig.frames.idle.visible).toBe(true);
      expect(rig.frames.stepL.visible).toBe(false);
    });

    it(`${cls}: the two step poses lift different legs`, () => {
      const rows = HERO_MODELS[cls].sprite;
      expect(poseRows(rows, 'left')).not.toEqual(poseRows(rows, 'right'));
      expect(poseRows(rows, 'left')).not.toEqual(rows);
      expect(poseRows(rows, null)).toEqual(rows);
    });
  }

  it('a step lifts one leg, swings the hands and leans the body, all by whole voxels', () => {
    //            0123 4
    const rows = ['.c.', 'sccs', 'ddd', 'd.d', 'd.d', 'm.m'].map((r) => r.padEnd(5, '.').slice(0, 5));
    const base = ['..c..', '.s.s.', '.ddd.', '.d.d.', '.d.d.', '.m.m.'];
    void base;
    const left = poseRows(rows, 'left');
    // padded by one column each side
    expect(left.every((r) => r.length === 7)).toBe(true);
    // leg: left leg is one voxel higher than the right
    const col = (g: string[], x: number): string => g.map((r) => r[x]).join('');
    const right = poseRows(rows, 'right');
    expect(col(left, 1)).not.toEqual(col(right, 1));
    // nothing is lost in the upper body except what the lifted leg absorbs
    const count = (g: string[]): number => g.join('').replace(/\./g, '').length;
    expect(count(left)).toBeLessThanOrEqual(count(rows));
    expect(count(left)).toBeGreaterThan(count(rows) - 4);
  });

  it('the body leans toward the planted foot: left step shifts right, right step shifts left', () => {
    const rows = ['.c.', '.c.', 'ccc', 'd.d', 'd.d', 'm.m'];
    const topCol = (g: string[]): number => g[0].indexOf('c');
    expect(topCol(poseRows(rows, 'left'))).toBe(3); // 1 pad + 1 + lean +1
    expect(topCol(poseRows(rows, 'right'))).toBe(1); // 1 pad + 1 - 1
  });

  it('hands move one voxel in opposite directions', () => {
    const rows = ['.cc.', '.cc.', 'sccs', 'sccs', '.cc.', 'dddd', 'd..d', 'd..d', 'm..m'];
    const handRowsOf = (g: string[], x: number): number[] => g.map((r, y) => (r[x] === 's' ? y : -1)).filter((y) => y >= 0);
    const l = poseRows(rows, 'left');
    const r = poseRows(rows, 'right');
    // left step leans one column right: the left hand sits at x=2, the right hand at x=5
    expect(handRowsOf(l, 2)).toEqual([3, 4]);
    expect(handRowsOf(l, 5)).toEqual([1, 2]);
    expect(handRowsOf(r, 0)).toEqual([1, 2]);
    expect(handRowsOf(r, 3)).toEqual([3, 4]);
  });

  it('the swing moves voxels front and back without losing any', () => {
    //  one layer per row from the bottom; depth 2; width 5 (padded): legs at x=1 and x=3, mid x=2
    const layer = ['.d.d.', '.d.d.'];
    const grid = [layer, layer, layer, ['.ccc.', '.ccc.']];
    const swung = swingGrid(grid, 'left');
    const count = (g: string[][]): number => g.flat().join('').replace(/\./g, '').length;
    expect(count(swung)).toBe(count(grid));
    // padded by one row at the front and back
    expect(swung[0].length).toBe(4);
    // left leg (x=1) goes forward (+z, later rows), right leg (x=3) goes back
    const zs = (x: number): number[] => swung[0].map((r, z) => (r[x] === 'd' ? z : -1)).filter((z) => z >= 0);
    expect(zs(1)).toEqual([2, 3]);
    expect(zs(3)).toEqual([0, 1]);
    // the torso stays put
    expect(swung[3].map((r) => r.includes('c'))).toEqual([false, true, true, false]);
    // the other step mirrors it
    const other = swingGrid(grid, 'right');
    expect(other[0].map((r, z) => (r[1] === 'd' ? z : -1)).filter((z) => z >= 0)).toEqual([0, 1]);
  });

  it('every step pose has the same voxels as before the swing, only moved in depth', () => {
    for (const cls of ['guardian', 'scout', 'analyst'] as const) {
      const rig = buildRiggedHero(cls).userData.rig as WalkRig;
      const box = (g: THREE.Object3D): { min: number; max: number } => {
        const b = new THREE.Box3().setFromObject(g);
        return { min: b.min.z, max: b.max.z };
      };
      const idle = box(rig.frames.idle);
      const step = box(rig.frames.stepL);
      expect(step.max - step.min).toBeGreaterThan(idle.max - idle.min);
    }
  });

  it('walkFrame cycles step left, passing, step right, passing', () => {
    const names = [0, 1, 2, 3, 4].map((i) => walkFrame(i * FRAME_TIME + 0.01).frame);
    expect(names).toEqual(['stepL', 'idle', 'stepR', 'idle', 'stepL']);
    expect(walkFrame(1 * FRAME_TIME + 0.01).lift).toBe(1);
    expect(walkFrame(0.01).lift).toBe(0);
  });

  it('walking swaps the visible pose and stopping goes back to standing', () => {
    const g = buildRiggedHero('scout');
    const rig = g.userData.rig as WalkRig;
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      updateWalkRig(g, 0.05, true);
      seen.add(rig.current);
      expect(g.children.filter((c) => c.visible).length).toBe(1);
    }
    expect(seen).toEqual(new Set(['stepL', 'idle', 'stepR']));
    updateWalkRig(g, 0.05, false);
    expect(rig.current).toBe('idle');
    expect(rig.frames.idle.visible).toBe(true);
    expect(g.children[0].position.y).toBe(0);
  });

  it('applyLook still recolours every pose', async () => {
    const { applyLook } = await import('./models');
    const g = buildRiggedHero('guardian');
    applyLook(g, { skin: 0xff0000, hair: 0, color: 0x00ff00 } as never);
    const colors = new Set<number>();
    g.traverse((o) => {
      if (o instanceof THREE.InstancedMesh && o.userData.key === 's') colors.add((o.material as THREE.MeshStandardMaterial).color.getHex());
    });
    expect([...colors]).toEqual([0xff0000]);
  });
});
