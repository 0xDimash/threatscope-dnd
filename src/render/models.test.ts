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
import { buildModel, buildRiggedHero, updateWalkRig, walkPose, type WalkRig } from './models';

const voxels = (g: THREE.Object3D): number => {
  let n = 0;
  g.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) n += o.count;
  });
  return n;
};

describe('walking rig', () => {
  for (const cls of ['guardian', 'scout', 'analyst'] as const) {
    it(`${cls}: the rig has exactly the voxels of the plain model`, () => {
      expect(voxels(buildRiggedHero(cls))).toBe(voxels(buildModel(HERO_MODELS[cls])));
    });

    it(`${cls}: legs are separate parts and swing in opposite directions`, () => {
      const g = buildRiggedHero(cls);
      const rig = g.userData.rig as WalkRig;
      expect(voxels(rig.legL)).toBeGreaterThan(0);
      expect(voxels(rig.legR)).toBe(voxels(rig.legL));
      for (let i = 0; i < 6; i++) updateWalkRig(g, 0.05, true);
      expect(Math.abs(rig.legL.rotation.x)).toBeGreaterThan(0.05);
      expect(rig.legL.rotation.x).toBeCloseTo(-rig.legR.rotation.x, 6);
    });
  }

  it('walkPose is zero when standing and bounded when walking', () => {
    expect(walkPose(1.3, 0)).toEqual({ legL: 0, legR: -0, lift: 0, sway: 0 });
    for (let p = 0; p < 7; p += 0.2) {
      const pose = walkPose(p, 1);
      expect(Math.abs(pose.legL)).toBeLessThanOrEqual(0.7 + 1e-9);
      expect(pose.lift).toBeGreaterThanOrEqual(0);
      expect(pose.lift).toBeLessThanOrEqual(0.025 + 1e-9);
    }
  });

  it('eases back to standing after the hero stops', () => {
    const g = buildRiggedHero('scout');
    const rig = g.userData.rig as WalkRig;
    for (let i = 0; i < 20; i++) updateWalkRig(g, 0.05, true);
    expect(rig.amount).toBeGreaterThan(0.9);
    for (let i = 0; i < 100; i++) updateWalkRig(g, 0.05, false);
    expect(rig.amount).toBe(0);
    expect(rig.legL.rotation.x).toBeCloseTo(0, 6);
    expect(rig.body.position.y).toBeCloseTo(0, 6);
  });

  it('applyLook still recolours the rigged hero', async () => {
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
