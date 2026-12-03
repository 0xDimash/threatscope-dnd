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
