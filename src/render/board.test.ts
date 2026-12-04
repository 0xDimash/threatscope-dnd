import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { generateBoard } from '../board/board';
import { buildTiles, cellToWorld, createBoardView, TILE } from './board';
import type { Stage } from './stage';

const BOARD = generateBoard(4);

function instancedMeshes(group: THREE.Group): THREE.InstancedMesh[] {
  const out: THREE.InstancedMesh[] = [];
  group.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) out.push(o);
  });
  return out;
}

describe('cellToWorld', () => {
  it('centres the board on the origin', () => {
    expect(cellToWorld({ x: 4, y: 4 }, 9)).toEqual({ x: 0, z: 0 });
    const a = cellToWorld({ x: 0, y: 0 }, 9);
    const b = cellToWorld({ x: 8, y: 8 }, 9);
    expect(a.x + b.x).toBe(0);
    expect(a.z + b.z).toBe(0);
  });

  it('spaces neighbours by TILE', () => {
    const a = cellToWorld({ x: 2, y: 3 }, 9);
    const right = cellToWorld({ x: 3, y: 3 }, 9);
    const down = cellToWorld({ x: 2, y: 4 }, 9);
    expect(right.x - a.x).toBe(TILE);
    expect(right.z).toBe(a.z);
    expect(down.z - a.z).toBe(TILE);
  });
});

describe('buildTiles', () => {
  it('uses a handful of instanced meshes, not one per tile', () => {
    const meshes = instancedMeshes(buildTiles(BOARD));
    expect(meshes.length).toBeGreaterThan(0);
    expect(meshes.length).toBeLessThanOrEqual(6);
  });

  it('holds one obstacle instance per obstacle', () => {
    const obstacles = buildTiles(BOARD).getObjectByName('board-obstacles') as THREE.InstancedMesh;
    expect(obstacles).toBeInstanceOf(THREE.InstancedMesh);
    expect(obstacles.count).toBe(BOARD.obstacles.length);
  });
});

describe('createBoardView', () => {
  function makeStage(): { stage: Stage; frames: Array<(t: number, dt: number) => void> } {
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x101020, 5, 60);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 60);
    const frames: Array<(t: number, dt: number) => void> = [];
    const stage = {
      scene,
      camera,
      onFrame: (cb: (t: number, dt: number) => void): void => void frames.push(cb),
    } as unknown as Stage;
    return { stage, frames };
  }

  it('shows a mission and hides without leaving the board in the scene', () => {
    const { stage, frames } = makeStage();
    const view = createBoardView(stage);
    view.show({ board: BOARD, hero: { cls: 'scout', look: { skin: 0, hair: 0, color: 0 } } });
    view.setMission(BOARD.marks.slice(0, 3), false);
    view.setPatrols([BOARD.patrols[0].path[0]], 1);
    view.hopTo(BOARD.marks[0], 1);
    for (let i = 0; i < 90; i++) for (const cb of [...frames]) cb(i / 60, 1 / 60);
    expect(view.active).toBe(true);
    expect(stage.camera.position.y).toBeGreaterThan(0);
    view.hide();
    expect(view.active).toBe(false);
    expect((stage.scene.fog as THREE.Fog).far).toBe(60);
  });
});
