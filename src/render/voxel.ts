import * as THREE from 'three';
import { hash3 } from '../world/gen';
import { getRoundedVoxels } from './look';

export const VOXEL = 0.1;

/**
 * A cube with its edges pulled in: every vertex is clamped to an inner cube, then pushed back
 * out by `radius` along the direction of the clamp, which rounds the edges and corners.
 * The normals point along that direction, so the faces shade flat and the edges shade soft.
 */
export function roundedVoxelGeometry(size: number, segments = 2): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(size, size, size, segments, segments, segments);
  const half = size / 2;
  const radius = size * 0.18;
  const inner = half - radius;
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const nor = geo.getAttribute('normal') as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  const n = new THREE.Vector3();
  const clamp = (v: number): number => Math.max(-inner, Math.min(inner, v));
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    q.set(clamp(p.x), clamp(p.y), clamp(p.z));
    n.copy(p).sub(q).normalize();
    pos.setXYZ(i, q.x + n.x * radius, q.y + n.y * radius, q.z + n.z * radius);
    nor.setXYZ(i, n.x, n.y, n.z);
  }
  pos.needsUpdate = true;
  nor.needsUpdate = true;
  geo.computeBoundingBox();
  return geo;
}

let plainGeometry: THREE.BufferGeometry | null = null;
let roundedGeometry: THREE.BufferGeometry | null = null;

/**
 * The geometry every voxel mesh uses, chosen by the setting. Both variants are cached and shared,
 * so per-model disposal must never dispose them (see `disposeVoxelModel`).
 */
function voxelGeometry(): THREE.BufferGeometry {
  if (getRoundedVoxels()) {
    return (roundedGeometry ??= roundedVoxelGeometry(VOXEL * 0.96));
  }
  return (plainGeometry ??= new THREE.BoxGeometry(VOXEL * 0.96, VOXEL * 0.96, VOXEL * 0.96));
}

/** Deterministic per-instance brightness, 0.94 to 1.06, so a flat colour gets some life. */
export function jitter(index: number): number {
  return 0.94 + (hash3(0, index, 0) % 13) / 100;
}

/**
 * Builds a voxel model from a grid: grid[layer][row] is a string, layers go bottom to top,
 * '.' is empty. Row index grows toward +z (the front), column index toward +x.
 * One InstancedMesh per colour key. Keys listed in `glow` are emissive (they bloom).
 */
export function buildVoxelModel(
  grid: string[][],
  palette: Record<string, number>,
  glow = '',
): THREE.Group {
  const spots = new Map<string, Array<[number, number, number]>>();
  let width = 0;
  let depth = 0;
  for (const layer of grid) {
    depth = Math.max(depth, layer.length);
    for (const row of layer) width = Math.max(width, row.length);
  }
  grid.forEach((layer, y) => {
    layer.forEach((row, z) => {
      for (let x = 0; x < row.length; x++) {
        const key = row[x];
        if (key === '.' || key === ' ') continue;
        if (!(key in palette)) throw new Error(`voxel colour '${key}' missing from palette`);
        let list = spots.get(key);
        if (!list) spots.set(key, (list = []));
        list.push([x - (width - 1) / 2, y, z - (depth - 1) / 2]);
      }
    });
  });

  const group = new THREE.Group();
  const m = new THREE.Matrix4();
  const tint = new THREE.Color();
  const rounded = getRoundedVoxels();
  let index = 0;
  for (const [key, list] of spots) {
    const isGlow = glow.includes(key);
    const material = new THREE.MeshStandardMaterial({
      color: palette[key],
      roughness: 0.75,
      metalness: 0.05,
      emissive: isGlow ? palette[key] : 0x000000,
      emissiveIntensity: isGlow ? 0.55 : 0,
    });
    const mesh = new THREE.InstancedMesh(voxelGeometry(), material, list.length);
    list.forEach(([x, y, z], i) => {
      m.makeTranslation(x * VOXEL, (y + 0.5) * VOXEL, z * VOXEL);
      mesh.setMatrixAt(i, m);
      if (rounded) mesh.setColorAt(i, tint.setScalar(jitter(index++)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.userData.key = key;
    group.add(mesh);
  }
  return group;
}

/** Disposes materials of a built model (geometry is shared and kept). */
export function disposeVoxelModel(group: THREE.Group): void {
  group.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) {
      (o.material as THREE.Material).dispose();
      o.dispose();
    }
  });
}
