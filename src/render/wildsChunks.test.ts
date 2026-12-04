import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { CHUNK_SIZE, chunkCentre, chunkContent, type ChunkContent, type PropKind } from '../world/gen';
import { NPC_MODEL, buildModel, toGrid } from './models';
import { WILD_GLOW, WILD_PALETTE, buildGate, propGrid, voxelCount } from './wildsProps';
import { buildChunk, disposeChunk } from './wildsChunks';

const KINDS: PropKind[] = ['tree', 'pine', 'rock', 'ruin', 'campfire', 'hut'];

describe('wildsProps', () => {
  it('every prop grid is rectangular, non-empty and uses only palette colours', () => {
    for (const kind of [...KINDS, 'signpost', 'stone', 'flowers'] as PropKind[]) {
      const grid = propGrid(kind);
      expect(grid.length).toBeGreaterThan(0);
      expect(voxelCount(kind)).toBeGreaterThan(0);
      const width = grid[0][0].length;
      for (const layer of grid) {
        for (const row of layer) {
          expect(row.length).toBe(width);
          for (const ch of row) if (ch !== '.') expect(WILD_PALETTE).toHaveProperty(ch);
        }
      }
    }
  });

  it('the standing stone has glowing runes', () => {
    const grid = propGrid('stone').flat().join('');
    expect(grid).toContain('n');
    expect(WILD_GLOW).toContain('n');
  });

  it('tint 2 uses the autumn leaf keys, tint 0 the base keys', () => {
    const colors = (tint: 0 | 2): string[] => {
      const content: ChunkContent = {
        cx: 5,
        cz: 5,
        tint,
        props: [{ kind: 'tree', x: 60, z: 60, rot: 0, scale: 1, radius: 0.35 }],
      };
      const out: string[] = [];
      const color = new THREE.Color();
      buildChunk(content).traverse((o) => {
        if (!(o instanceof THREE.InstancedMesh) || !o.instanceColor) return;
        for (let i = 0; i < o.count; i++) {
          o.getColorAt(i, color);
          out.push(color.getHexString());
        }
      });
      return out;
    };
    const hex = (key: string): string => new THREE.Color(WILD_PALETTE[key]).getHexString();
    expect(colors(0)).toContain(hex('L'));
    expect(colors(0)).not.toContain(hex('A'));
    expect(colors(2)).toContain(hex('A'));
    expect(colors(2)).toContain(hex('B'));
  });

  it('the gate builds a model with glowing parts', () => {
    const gate = buildGate();
    const glowing = gate.children.some(
      (c) => c instanceof THREE.InstancedMesh && (c.material as THREE.MeshStandardMaterial).emissiveIntensity > 0,
    );
    expect(glowing).toBe(true);
  });
});

describe('buildChunk', () => {
  it('merges props into few instanced meshes holding every voxel', () => {
    const content = chunkContent(1, 3, 4);
    const g = buildChunk(content);
    const instanced = g.children.filter((c): c is THREE.InstancedMesh => c instanceof THREE.InstancedMesh);
    expect(g.children.length).toBeLessThanOrEqual(13);
    expect(instanced.reduce((n, m) => n + m.count, 0)).toBe(content.props.reduce((n, p) => n + voxelCount(p.kind), 0));
  });

  it('uses one plain InstancedMesh with per-instance colours plus one per glow key', () => {
    const g = buildChunk(chunkContent(1, 3, 4));
    const instanced = g.children.filter((c): c is THREE.InstancedMesh => c instanceof THREE.InstancedMesh);
    const plain = instanced.filter((m) => m.instanceColor !== null);
    expect(plain.length).toBe(1);
    const glowKeys = instanced.filter((m) => m.instanceColor === null).map((m) => String(m.userData.key));
    expect(new Set(glowKeys).size).toBe(glowKeys.length);
    expect(instanced.length).toBeLessThanOrEqual(4);
  });

  it('keeps every voxel near its chunk', () => {
    const content = chunkContent(7, -2, 5);
    const centre = chunkCentre(-2, 5);
    const m = new THREE.Matrix4();
    buildChunk(content).traverse((o) => {
      if (!(o instanceof THREE.InstancedMesh)) return;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        expect(Math.abs(m.elements[12] - centre.x)).toBeLessThanOrEqual(CHUNK_SIZE / 2 + 2);
        expect(Math.abs(m.elements[14] - centre.z)).toBeLessThanOrEqual(CHUNK_SIZE / 2 + 2);
      }
    });
  });

  it('the village has a glowing campfire', () => {
    let glow = false;
    buildChunk(chunkContent(1, 0, 0)).traverse((o) => {
      if (o instanceof THREE.InstancedMesh && (o.material as THREE.MeshStandardMaterial).emissiveIntensity > 0) glow = true;
    });
    expect(glow).toBe(true);
  });

  it('disposeChunk disposes each instanced mesh and can run twice', () => {
    const g = buildChunk(chunkContent(1, 3, 4));
    const spies: Array<ReturnType<typeof vi.spyOn>> = [];
    g.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) spies.push(vi.spyOn(o, 'dispose'));
    });
    expect(spies.length).toBeGreaterThan(0);
    disposeChunk(g);
    disposeChunk(g);
    spies.forEach((s) => expect(s).toHaveBeenCalled());
  });
});

describe('chunk budget', () => {
  const chunkVoxels = (c: ChunkContent): number => c.props.reduce((n, p) => n + voxelCount(p.kind), 0);

  it('a typical chunk stays under 4000 voxels and 4 instanced meshes; the village stays under 8000', () => {
    const counts: number[] = [];
    let meshes = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const content = chunkContent(seed, 3, 4);
      counts.push(chunkVoxels(content));
      meshes = Math.max(meshes, buildChunk(content).children.filter((c) => c instanceof THREE.InstancedMesh).length);
    }
    expect(Math.max(...counts)).toBeLessThan(4000);
    expect(meshes).toBeLessThanOrEqual(4);
    expect(chunkVoxels(chunkContent(1, 0, 0))).toBeLessThan(8000);
  });
});

describe('NPC_MODEL', () => {
  it('is a valid sprite and builds meshes', () => {
    expect(() => toGrid(NPC_MODEL)).not.toThrow();
    expect(buildModel(NPC_MODEL).children.length).toBeGreaterThan(0);
  });
});
