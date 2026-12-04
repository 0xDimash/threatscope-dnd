import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { setRoundedVoxels } from './look';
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

  it('gives every voxel of a rounded model its own instance brightness', () => {
    setRoundedVoxels(true);
    const g = buildVoxelModel([['aaaa']], { a: 0xffffff });
    const mesh = g.children[0] as THREE.InstancedMesh;
    expect(mesh.instanceColor).not.toBeNull();
    const color = new THREE.Color();
    mesh.getColorAt(0, color);
    expect(color.r).toBeCloseTo(jitter(0), 6);
  });
});

describe('voxel geometry follows the rounded setting', () => {
  afterEach(() => setRoundedVoxels(false));

  it('builds plain boxes with no instance colour when rounded is off', () => {
    setRoundedVoxels(false);
    const g = buildVoxelModel([['aa']], { a: 0xffffff });
    const mesh = g.children[0] as THREE.InstancedMesh;
    expect(mesh.geometry).toBeInstanceOf(THREE.BoxGeometry);
    expect(mesh.geometry.getAttribute('position').count).toBe(24);
    expect(mesh.instanceColor).toBeNull();
  });

  it('builds rounded voxels with instance colour when rounded is on', () => {
    setRoundedVoxels(true);
    const g = buildVoxelModel([['aa']], { a: 0xffffff });
    const mesh = g.children[0] as THREE.InstancedMesh;
    expect(mesh.geometry.getAttribute('position').count).toBe(54);
    expect(mesh.instanceColor).not.toBeNull();
  });

  it('keeps the same mesh count either way', () => {
    const grid = [['ab', 'ba']];
    const palette = { a: 0xffffff, b: 0x000000 };
    setRoundedVoxels(false);
    const plain = buildVoxelModel(grid, palette);
    setRoundedVoxels(true);
    const rounded = buildVoxelModel(grid, palette);
    expect(rounded.children.length).toBe(plain.children.length);
    expect(rounded.children.map((m) => (m as THREE.InstancedMesh).count)).toEqual(
      plain.children.map((m) => (m as THREE.InstancedMesh).count),
    );
  });
});
