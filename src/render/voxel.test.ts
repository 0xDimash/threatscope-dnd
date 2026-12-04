import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { VOXEL, buildVoxelModel, jitter, roundedVoxelGeometry } from './voxel';

describe('rounded voxel geometry', () => {
  it('has a sane vertex count and fits its size', () => {
    const size = VOXEL * 0.96;
    const geo = roundedVoxelGeometry(size);
    const positions = geo.getAttribute('position') as THREE.BufferAttribute;
    expect(positions.count).toBeGreaterThan(8);
    expect(positions.count).toBeLessThan(200);
    const box = new THREE.Box3().setFromBufferAttribute(positions);
    expect(box.min.x).toBeGreaterThanOrEqual(-size / 2 - 1e-6);
    expect(box.max.x).toBeLessThanOrEqual(size / 2 + 1e-6);
    expect(box.min.y).toBeGreaterThanOrEqual(-size / 2 - 1e-6);
    expect(box.max.y).toBeLessThanOrEqual(size / 2 + 1e-6);
    expect(box.min.z).toBeGreaterThanOrEqual(-size / 2 - 1e-6);
    expect(box.max.z).toBeLessThanOrEqual(size / 2 + 1e-6);
  });

  it('softens the corners inside the box', () => {
    const size = 1;
    const geo = roundedVoxelGeometry(size);
    const positions = geo.getAttribute('position') as THREE.BufferAttribute;
    const p = new THREE.Vector3();
    let corner = 0;
    for (let i = 0; i < positions.count; i++) {
      p.fromBufferAttribute(positions, i);
      corner = Math.max(corner, Math.abs(p.x) + Math.abs(p.y) + Math.abs(p.z));
    }
    expect(corner).toBeLessThan(size * 1.5);
  });
});

describe('jitter', () => {
  it('stays within 0.94 and 1.06 and is deterministic', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 200; i++) {
      const j = jitter(i);
      expect(j).toBeGreaterThanOrEqual(0.94);
      expect(j).toBeLessThanOrEqual(1.06);
      expect(jitter(i)).toBe(j);
      seen.add(j);
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it('gives every voxel of a model its own instance brightness', () => {
    const g = buildVoxelModel([['aaaa']], { a: 0xffffff });
    const mesh = g.children[0] as THREE.InstancedMesh;
    expect(mesh.instanceColor).not.toBeNull();
    const color = new THREE.Color();
    mesh.getColorAt(0, color);
    expect(color.r).toBeCloseTo(jitter(0), 6);
  });
});
