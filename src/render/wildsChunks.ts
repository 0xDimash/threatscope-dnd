import * as THREE from 'three';
import { CHUNK_SIZE, chunkCentre, type ChunkContent } from '../world/gen';
import { VOXEL } from './voxel';
import { WILD_GLOW, WILD_PALETTE, propGrid } from './wildsProps';

const SHARED_GEOMETRY = new THREE.BoxGeometry(VOXEL * 0.96, VOXEL * 0.96, VOXEL * 0.96);
const GROUND_GEOMETRY = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE);

/** Three shared ground materials, one per chunk tint. */
const GROUND_MATERIALS: THREE.MeshStandardMaterial[] = [0x1d4d3a, 0x2a4a2c, 0x3a4630].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0 }),
);

/** One shared material for every non-glowing voxel; the colour comes per instance. */
const PLAIN_MATERIAL = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.05 });

/** One shared material per glowing colour key, across every chunk. */
const GLOW_MATERIALS: Record<string, THREE.MeshStandardMaterial> = {};
function glowMaterial(key: string): THREE.MeshStandardMaterial {
  if (!GLOW_MATERIALS[key]) {
    GLOW_MATERIALS[key] = new THREE.MeshStandardMaterial({
      color: WILD_PALETTE[key],
      roughness: 0.85,
      metalness: 0.05,
      emissive: WILD_PALETTE[key],
      emissiveIntensity: 0.6,
    });
  }
  return GLOW_MATERIALS[key];
}

/** Per-tint leaf recolours: cheap variety without new geometry. */
const TINT_KEYS: Record<0 | 1 | 2, Record<string, string>> = {
  0: {},
  1: { L: 'l', l: 'L' },
  2: { L: 'A', l: 'B', P: 'Q' },
};

/**
 * World-space chunk: one ground plane at the chunk centre, one InstancedMesh for all
 * non-glowing voxels (per-instance colours, one shared material) and one InstancedMesh per
 * glowing colour key. Instance position = prop position + Y-rotation by `rot` of the voxel
 * offset (centred like `buildVoxelModel`, scaled by `scale`).
 */
export function buildChunk(content: ChunkContent): THREE.Group {
  const group = new THREE.Group();

  const ground = new THREE.Mesh(GROUND_GEOMETRY, GROUND_MATERIALS[content.tint]);
  ground.rotation.x = -Math.PI / 2;
  const centre = chunkCentre(content.cx, content.cz);
  ground.position.set(centre.x, 0, centre.z);
  group.add(ground);

  const plain: Array<{ m: THREE.Matrix4; key: string }> = [];
  const glow = new Map<string, THREE.Matrix4[]>();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const offset = new THREE.Vector3();
  const m = new THREE.Matrix4();

  for (const p of content.props) {
    const grid = propGrid(p.kind);
    const w = grid[0][0].length;
    const d = grid[0].length;
    for (let y = 0; y < grid.length; y++) {
      for (let z = 0; z < d; z++) {
        const row = grid[y][z];
        for (let x = 0; x < w; x++) {
          const raw = row[x];
          if (raw === '.' || raw === ' ') continue;
          const key = TINT_KEYS[content.tint][raw] ?? raw;
          offset.set(
            (x - (w - 1) / 2) * VOXEL * p.scale,
            (y + 0.5) * VOXEL * p.scale,
            (z - (d - 1) / 2) * VOXEL * p.scale,
          );
          euler.set(0, p.rot, 0);
          quat.setFromEuler(euler);
          offset.applyQuaternion(quat);
          m.makeTranslation(p.x + offset.x, offset.y, p.z + offset.z);
          if (WILD_GLOW.includes(key)) {
            let list = glow.get(key);
            if (!list) glow.set(key, (list = []));
            list.push(m.clone());
          } else {
            plain.push({ m: m.clone(), key });
          }
        }
      }
    }
  }

  if (plain.length > 0) {
    const mesh = new THREE.InstancedMesh(SHARED_GEOMETRY, PLAIN_MATERIAL, plain.length);
    const color = new THREE.Color();
    plain.forEach((spot, i) => {
      mesh.setMatrixAt(i, spot.m);
      mesh.setColorAt(i, color.set(WILD_PALETTE[spot.key]));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
  }

  for (const [key, list] of glow) {
    const mesh = new THREE.InstancedMesh(SHARED_GEOMETRY, glowMaterial(key), list.length);
    list.forEach((mat, i) => mesh.setMatrixAt(i, mat));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.userData.key = key;
    group.add(mesh);
  }
  return group;
}

/** Disposes only the instanced meshes; geometry and materials are shared and kept. */
export function disposeChunk(g: THREE.Group): void {
  g.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) o.dispose();
  });
}
