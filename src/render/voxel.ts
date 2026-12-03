import * as THREE from 'three';

export const VOXEL = 0.1;
const SHARED_GEOMETRY = new THREE.BoxGeometry(VOXEL * 0.96, VOXEL * 0.96, VOXEL * 0.96);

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
  for (const [key, list] of spots) {
    const isGlow = glow.includes(key);
    const material = new THREE.MeshStandardMaterial({
      color: palette[key],
      roughness: 0.75,
      metalness: 0.05,
      emissive: isGlow ? palette[key] : 0x000000,
      emissiveIntensity: isGlow ? 0.85 : 0,
    });
    const mesh = new THREE.InstancedMesh(SHARED_GEOMETRY, material, list.length);
    list.forEach(([x, y, z], i) => {
      m.makeTranslation(x * VOXEL, (y + 0.5) * VOXEL, z * VOXEL);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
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
