import * as THREE from 'three';
import type { Board, Cell } from '../board/board';
import type { Judgement } from '../board/beat';
import {
  applyLook,
  buildModel,
  buildRiggedHero,
  NPC_MODEL,
  updateWalkRig,
  type HeroClass,
  type HeroLook,
} from './models';
import { PALETTE } from './palette';
import type { Stage } from './stage';
import { buildVoxelModel, disposeVoxelModel } from './voxel';
import { createScanFx, type ScanFx } from './scanFx';
import { buildGate } from './wildsProps';

export const TILE = 1;

/** Camera sits this far above the horizon, looking down at the board. */
const PITCH = (50 * Math.PI) / 180;
/** Seconds a hop spends in the air. */
const HOP_ARC = 0.45;
/** Seconds the sideways stumble shake lasts. */
const STUMBLE_TIME = 0.25;
/** Seconds the hit flash tile stays lit. */
const FLASH_TIME = 0.3;

const TOKEN_PALETTE: Record<string, number> = {
  d: PALETTE.dark,
  v: PALETTE.violet,
  x: PALETTE.red,
};
const TOKEN_GLOW = 'x';
/** Board floor is brighter than the dungeon so tiles and obstacles read at a glance. */
const FLOOR_TINTS = [0x2a4a7a, 0x35609a];
const OBSTACLE_COLOR = 0x9fb4e0;
/** Extra ambient light that only lives under the board root, so it switches off with the board. */
const BOARD_AMBIENT = 1.1;
/** A small hooded figure, bottom layer first (one row deep). */
const TOKEN_GRID: string[][] = [
  ['..d..'],
  ['..d..'],
  ['.vvv.'],
  ['.vvv.'],
  ['.vxv.'],
  ['..v..'],
];

/** Board cells are centred on the origin; x grows right, y grows toward the camera. */
export function cellToWorld(c: Cell, size = 9): { x: number; z: number } {
  const mid = (size - 1) / 2;
  return { x: (c.x - mid) * TILE, z: (c.y - mid) * TILE };
}

/** Two alternating floor tints and one obstacle mesh; every tile is one instance. */
export function buildTiles(board: Board): THREE.Group {
  const group = new THREE.Group();
  group.name = 'board-tiles';

  const floorGeometry = new THREE.BoxGeometry(TILE * 0.96, 0.1, TILE * 0.96);
  const rows: Array<Array<[number, number]>> = [[], []];
  for (let y = 0; y < board.size; y++) {
    for (let x = 0; x < board.size; x++) rows[(x + y) % 2].push([x, y]);
  }
  const tints = FLOOR_TINTS;
  const matrix = new THREE.Matrix4();
  rows.forEach((cells, i) => {
    const material = new THREE.MeshStandardMaterial({ color: tints[i], roughness: 0.9, metalness: 0.05 });
    const mesh = new THREE.InstancedMesh(floorGeometry, material, cells.length);
    mesh.name = i === 0 ? 'board-floor-a' : 'board-floor-b';
    cells.forEach(([x, y], n) => {
      const p = cellToWorld({ x, y }, board.size);
      mesh.setMatrixAt(n, matrix.makeTranslation(p.x, -0.05, p.z));
    });
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  });

  const obstacleGeometry = new THREE.BoxGeometry(TILE * 0.7, 0.6, TILE * 0.7);
  const obstacleMaterial = new THREE.MeshStandardMaterial({ color: OBSTACLE_COLOR, roughness: 0.85 });
  const obstacles = new THREE.InstancedMesh(obstacleGeometry, obstacleMaterial, board.obstacles.length);
  obstacles.name = 'board-obstacles';
  board.obstacles.forEach((c, i) => {
    const p = cellToWorld(c, board.size);
    obstacles.setMatrixAt(i, matrix.makeTranslation(p.x, 0.3, p.z));
  });
  obstacles.instanceMatrix.needsUpdate = true;
  group.add(obstacles);

  return group;
}

export interface BoardView {
  show(o: { board: Board; hero: { cls: HeroClass; look: HeroLook } }): void;
  hide(): void;
  setHero(c: Cell): void;
  hopTo(c: Cell, duration: number): void;
  stumble(): void;
  setMission(marks: Cell[] | null, gateOpen: boolean): void;
  markVisited(i: number): void;
  setGateOpen(open: boolean): void;
  setPatrols(cells: Cell[], duration: number): void;
  flash(j: Judgement | 'hit'): void;
  readonly active: boolean;
}

interface Hop {
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  to: Cell;
  start: number;
  duration: number;
}

interface MarkTile {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
}

interface PatrolToken {
  group: THREE.Group;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  start: number;
  duration: number;
  cellX: number;
  cellZ: number;
}

const flashColor = (j: Judgement | 'hit'): number => {
  if (j === 'perfect') return PALETTE.amber;
  if (j === 'good') return PALETTE.teal;
  return PALETTE.red;
};

export function createBoardView(stage: Stage): BoardView {
  const root = new THREE.Group();
  root.name = 'board';
  root.visible = false;
  stage.scene.add(root);
  // A light inside a hidden group is skipped by the renderer, so this is board-only lighting.
  root.add(new THREE.AmbientLight(0xffffff, BOARD_AMBIENT));

  const fog = stage.scene.fog;
  let fogFar = fog instanceof THREE.Fog ? fog.far : 0;

  let board: Board | null = null;
  let tiles: THREE.Group | null = null;
  let hero: THREE.Group | null = null;
  let npc: THREE.Group | null = null;
  let gate: THREE.Group | null = null;
  let heroCell: Cell | null = null;
  let marks: MarkTile[] = [];
  let patrols: PatrolToken[] = [];
  let scan: ScanFx | null = null;

  let on = false;
  let lastT = 0;
  let hop: Hop | null = null;
  let stumbleAt = -1;
  let flashAt = -1;
  let lastAspect = 0;

  const flashMesh = new THREE.Mesh(
    new THREE.BoxGeometry(TILE * 0.9, 0.04, TILE * 0.9),
    new THREE.MeshBasicMaterial({ color: PALETTE.amber, transparent: true, opacity: 0, depthWrite: false }),
  );
  flashMesh.name = 'board-flash';
  flashMesh.position.y = 0.05;
  flashMesh.visible = false;
  root.add(flashMesh);

  const placeCamera = (): number => {
    const size = board ? board.size : 9;
    const half = (size * TILE) / 2 + 0.6;
    const cam = stage.camera;
    const tan = Math.tan((cam.fov * Math.PI) / 360);
    const aspect = cam.aspect > 0 ? cam.aspect : 1;
    // portrait windows see less across, so pull back until the board fits both ways
    const distance = Math.max(half / tan, half / (tan * aspect)) * 1.25;
    cam.position.set(0, Math.sin(PITCH) * distance, Math.cos(PITCH) * distance);
    cam.lookAt(0, 0, 0);
    lastAspect = cam.aspect;
    return distance;
  };

  const clearMarks = (): void => {
    for (const m of marks) {
      root.remove(m.mesh);
      m.mesh.geometry.dispose();
      m.material.dispose();
    }
    marks = [];
  };

  const clearPatrols = (): void => {
    for (const p of patrols) {
      root.remove(p.group);
      disposeVoxelModel(p.group);
    }
    patrols = [];
  };

  const disposeTiles = (): void => {
    if (!tiles) return;
    root.remove(tiles);
    tiles.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
        o.dispose();
      }
    });
    tiles = null;
  };

  const disposeHero = (): void => {
    if (!hero) return;
    root.remove(hero);
    disposeVoxelModel(hero);
    hero = null;
    heroCell = null;
  };

  stage.onFrame((t, dt) => {
    lastT = t;
    if (!on || !board) return;
    if (stage.camera.aspect !== lastAspect) placeCamera();

    let x = 0;
    let z = 0;
    let y = 0;
    if (hero && heroCell) {
      const here = cellToWorld(heroCell, board.size);
      x = here.x;
      z = here.z;
      if (hop) {
        const p = Math.min(1, (t - hop.start) / hop.duration);
        x = hop.fromX + (hop.toX - hop.fromX) * p;
        z = hop.fromZ + (hop.toZ - hop.fromZ) * p;
        y = Math.sin(Math.PI * p) * HOP_ARC;
        if (p >= 1) {
          heroCell = hop.to;
          hop = null;
          x = cellToWorld(heroCell, board.size).x;
          z = cellToWorld(heroCell, board.size).z;
          y = 0;
        }
      }
      let shake = 0;
      if (stumbleAt >= 0) {
        const e = t - stumbleAt;
        if (e >= STUMBLE_TIME) stumbleAt = -1;
        else shake = Math.sin(e * Math.PI * 12) * 0.14 * (1 - e / STUMBLE_TIME);
      }
      hero.position.set(x + shake, y, z);
      updateWalkRig(hero, dt, y > 0);
      scan?.update(t, x, z);

      for (const token of patrols) {
        const p = token.duration > 0 ? Math.min(1, (t - token.start) / token.duration) : 1;
        token.group.position.set(
          token.fromX + (token.toX - token.fromX) * p,
          0,
          token.fromZ + (token.toZ - token.fromZ) * p,
        );
        if (p >= 1) {
          token.fromX = token.toX;
          token.fromZ = token.toZ;
        }
      }

      marks.forEach((m, i) => {
        if (m.material.emissiveIntensity < 0.3) return; // visited stays dim
        m.material.emissiveIntensity = 0.7 + Math.sin(t * 4 + i) * 0.2;
      });
    }

    if (flashAt >= 0) {
      const p = (t - flashAt) / FLASH_TIME;
      if (p >= 1) {
        flashAt = -1;
        flashMesh.visible = false;
      } else {
        (flashMesh.material as THREE.MeshBasicMaterial).opacity = 0.65 * (1 - p);
      }
    }
  });

  return {
    show(o) {
      if (on) this.hide();
      board = o.board;
      if (fog instanceof THREE.Fog) fogFar = fog.far;

      tiles = buildTiles(board);
      root.add(tiles);
      const size = board.size;
      scan = createScanFx(
        board.obstacles.map((c) => cellToWorld(c, size)),
        (tiles.getObjectByName('board-obstacles') as THREE.InstancedMesh | undefined) ?? null,
      );
      root.add(scan.root);

      hero = buildRiggedHero(o.hero.cls);
      hero.name = 'board-hero';
      applyLook(hero, o.hero.look);
      hero.rotation.y = 0;
      const start = cellToWorld(board.start, board.size);
      hero.position.set(start.x, 0, start.z);
      root.add(hero);
      heroCell = { ...board.start };

      npc = buildModel(NPC_MODEL);
      npc.name = 'board-npc';
      const npcAt = cellToWorld(board.npc, board.size);
      npc.position.set(npcAt.x, 0, npcAt.z);
      npc.rotation.y = Math.atan2(start.x - npcAt.x, start.z - npcAt.z);
      root.add(npc);

      gate = buildGate();
      gate.name = 'board-gate';
      const gateAt = cellToWorld(board.gate, board.size);
      gate.position.set(gateAt.x, 0, gateAt.z);
      gate.visible = false;
      root.add(gate);

      hop = null;
      stumbleAt = -1;
      flashAt = -1;
      flashMesh.visible = false;

      const distance = placeCamera();
      if (fog instanceof THREE.Fog) fog.far = Math.max(40, distance * 3);
      on = true;
      root.visible = true;
    },

    hide() {
      on = false;
      root.visible = false;
      scan?.dispose();
      scan = null;
      disposeTiles();
      disposeHero();
      if (npc) {
        root.remove(npc);
        disposeVoxelModel(npc);
        npc = null;
      }
      if (gate) {
        root.remove(gate);
        disposeVoxelModel(gate);
        gate = null;
      }
      clearMarks();
      clearPatrols();
      board = null;
      hop = null;
      stumbleAt = -1;
      flashAt = -1;
      flashMesh.visible = false;
      if (fog instanceof THREE.Fog) fog.far = fogFar;
    },

    setHero(c) {
      heroCell = { ...c };
      hop = null;
      if (!hero || !board) return;
      const p = cellToWorld(c, board.size);
      hero.position.set(p.x, 0, p.z);
    },

    hopTo(c, duration) {
      if (!hero || !board) return;
      const to = cellToWorld(c, board.size);
      hop = {
        fromX: hero.position.x,
        fromZ: hero.position.z,
        toX: to.x,
        toZ: to.z,
        to: { ...c },
        start: lastT,
        duration: Math.max(0.05, duration),
      };
      stumbleAt = -1;
    },

    stumble() {
      stumbleAt = lastT;
    },

    setMission(cells, open) {
      clearMarks();
      if (gate) gate.visible = cells !== null;
      if (!cells || !board) return;
      for (const c of cells) {
        const p = cellToWorld(c, board.size);
        const material = new THREE.MeshStandardMaterial({
          color: PALETTE.amber,
          emissive: PALETTE.amber,
          emissiveIntensity: 0.8,
          roughness: 0.6,
        });
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.82, 0.04, TILE * 0.82), material);
        mesh.name = 'board-mark';
        mesh.position.set(p.x, 0.03, p.z);
        root.add(mesh);
        marks.push({ mesh, material });
      }
      this.setGateOpen(open);
    },

    markVisited(i) {
      const m = marks[i];
      if (!m) return;
      m.material.emissiveIntensity = 0.08;
      m.material.color.setHex(PALETTE.dark);
    },

    setGateOpen(open) {
      gate?.traverse((o) => {
        if (!(o instanceof THREE.InstancedMesh)) return;
        const material = o.material as THREE.MeshStandardMaterial;
        if (material.emissiveIntensity > 0) material.emissiveIntensity = open ? 1.3 : 0.55;
      });
    },

    setPatrols(cells, duration) {
      if (!board) return;
      const size = board.size;
      while (patrols.length > cells.length) {
        const token = patrols.pop() as PatrolToken;
        root.remove(token.group);
        disposeVoxelModel(token.group);
      }
      while (patrols.length < cells.length) {
        const group = buildVoxelModel(TOKEN_GRID, TOKEN_PALETTE, TOKEN_GLOW);
        group.name = 'board-patrol';
        group.scale.setScalar(1.3);
        root.add(group);
        const c = cells[patrols.length];
        const p = cellToWorld(c, size);
        group.position.set(p.x, 0, p.z);
        patrols.push({
          group,
          fromX: p.x,
          fromZ: p.z,
          toX: p.x,
          toZ: p.z,
          start: lastT,
          duration: 0,
          cellX: c.x,
          cellZ: c.y,
        });
      }
      patrols.forEach((token, i) => {
        const c = cells[i];
        if (token.cellX === c.x && token.cellZ === c.y) return;
        const p = cellToWorld(c, size);
        token.fromX = token.group.position.x;
        token.fromZ = token.group.position.z;
        token.toX = p.x;
        token.toZ = p.z;
        token.start = lastT;
        token.duration = Math.max(0.05, duration);
        token.cellX = c.x;
        token.cellZ = c.y;
      });
    },

    flash(j) {
      if (!heroCell || !board) return;
      const p = cellToWorld(heroCell, board.size);
      flashMesh.position.set(p.x, 0.05, p.z);
      (flashMesh.material as THREE.MeshBasicMaterial).color.setHex(flashColor(j));
      flashAt = lastT;
      flashMesh.visible = true;
    },

    get active() {
      return on;
    },
  };
}
