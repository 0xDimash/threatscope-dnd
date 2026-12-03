import * as THREE from 'three';
import type { HeroClass, RoomId } from '../core/types';
import type { HeroLook } from '../core/hero';
import { crackMaterial } from './fx';
import { applyLook, buildModel, ENEMY_MODELS, HERO_MODELS, type ModelDef } from './models';
import { PALETTE } from './palette';
import type { Stage } from './stage';
import { buildVoxelModel, VOXEL } from './voxel';

const ACCENT: Record<RoomId, number> = {
  reception: PALETTE.teal,
  server: PALETTE.violet,
  vault: PALETTE.amber,
  network: PALETTE.green,
};

const FLOOR_W = 40;
const FLOOR_D = 30;
const WALL_H = 22;

/** A darker version of a colour, for trim that should not bloom. */
function dim(color: number): number {
  return new THREE.Color(color).multiplyScalar(0.45).getHex();
}

function floor(accent: number): THREE.Group {
  const rows: string[] = [];
  for (let z = 0; z < FLOOR_D; z++) {
    // the front edge gets a thin accent-coloured trim
    if (z === FLOOR_D - 1) {
      rows.push('e'.repeat(FLOOR_W));
      continue;
    }
    let row = '';
    for (let x = 0; x < FLOOR_W; x++) row += (x + z) % 2 === 0 ? 'a' : 'b';
    rows.push(row);
  }
  return buildVoxelModel([rows], { a: 0x1a2b58, b: 0x14224a, e: dim(accent) }, '');
}

function backWall(accent: number): THREE.Group {
  const layers: string[][] = [];
  for (let y = 0; y < WALL_H; y++) {
    let row = '';
    for (let x = 0; x < FLOOR_W; x++) {
      if (y >= WALL_H - 1) row += 'c';
      else row += (x + (y % 2) * 2) % 4 < 2 ? 'a' : 'b';
    }
    layers.push([row]);
  }
  return buildVoxelModel(layers, { a: 0x22377a, b: 0x1b2e68, c: dim(accent) }, '');
}

function sprite(
  rows: string[],
  palette: Record<string, number>,
  glow: string,
  depth: number,
): ModelDef {
  return { sprite: rows, depth, palette, glow };
}

function rackDef(): ModelDef {
  const rows = ['mmmmmmm'];
  for (let i = 0; i < 4; i++) rows.push('mkkkkkm', 'mgkxktm', 'mkkkkkm', 'mmmmmmm');
  return sprite(rows, { m: PALETTE.steel, k: PALETTE.dark, g: PALETTE.green, x: PALETTE.red, t: PALETTE.teal }, 'gxt', 5);
}

function deskDef(): ModelDef {
  return sprite(
    [
      '.....tttt.....',
      '.....tttt.....',
      '......dd......',
      'llllllllllllll',
      'wwwwwwwwwwwwww',
      'ww..........ww',
      'ww..........ww',
    ],
    { t: PALETTE.teal, d: PALETTE.dark, l: 0x8a6238, w: PALETTE.brown },
    't',
    6,
  );
}

function vaultDoorDef(): ModelDef {
  const r = 8;
  const rows: string[] = [];
  for (let y = -r; y <= r; y++) {
    let row = '';
    for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y);
      if (d > r) row += '.';
      else if (d > r - 1.6) row += 'm';
      else if (Math.abs(x) <= 1 && Math.abs(y) <= 1) row += 'a';
      else if ((x === 0 || y === 0) && d < r - 2) row += 'a';
      else row += 'k';
    }
    rows.push(row);
  }
  return sprite(rows, { m: PALETTE.steel, k: PALETTE.dark, a: PALETTE.amber }, 'a', 3);
}

function switchDef(): ModelDef {
  return sprite(
    ['mmmmmmmmmm', 'mkgkgktktm', 'mkkkkkkkkm', 'mmmmmmmmmm'],
    { m: PALETTE.steel, k: PALETTE.dark, g: PALETTE.green, t: PALETTE.teal },
    'gt',
    5,
  );
}

function place(g: THREE.Object3D, x: number, y: number, z: number, scale = 1): THREE.Object3D {
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  return g;
}

function buildRoom(room: RoomId): THREE.Group {
  const g = new THREE.Group();
  const accent = ACCENT[room];
  g.add(place(floor(accent), 0, 0, 0));
  g.add(place(backWall(accent), 0, 0, -FLOOR_D * VOXEL * 0.5 - 0.05));
  const backZ = -1.1;
  if (room === 'reception') {
    g.add(place(buildModel(deskDef()), 0.9, 0, backZ));
  } else if (room === 'server') {
    [-1.5, -0.8, 0.8, 1.5].forEach((x) => g.add(place(buildModel(rackDef()), x, 0, backZ)));
  } else if (room === 'vault') {
    g.add(place(buildModel(vaultDoorDef()), 0, 0.3, backZ + 0.2));
  } else {
    g.add(place(buildModel(switchDef()), -1.2, 0, backZ));
    g.add(place(buildModel(switchDef()), -1.2, 0.5, backZ));
    g.add(place(buildModel(switchDef()), 1.2, 0, backZ));
  }
  return g;
}

export type SpotView = { decision: 'none' | 'reported' | 'sold' };

export interface World {
  /** Hero builder view: a big hero on the right, nothing else. */
  showPreview(cls: HeroClass, look: HeroLook): void;
  showRoom(room: RoomId, hero: { cls: HeroClass; look: HeroLook }, spots: SpotView[]): void;
  showBoss(hero: { cls: HeroClass; look: HeroLook }): void;
  setCracks(spots: SpotView[]): void;
  hideAll(): void;
}

export function createWorld(stage: Stage): World {
  const root = new THREE.Group();
  stage.scene.add(root);

  const rooms = new Map<RoomId, THREE.Group>();
  const getRoom = (room: RoomId): THREE.Group => {
    let g = rooms.get(room);
    if (!g) {
      g = buildRoom(room);
      g.visible = false;
      root.add(g);
      rooms.set(room, g);
    }
    return g;
  };

  const light = new THREE.PointLight(PALETTE.teal, 2.2, 9);
  light.position.set(0, 2.2, 1.5);
  root.add(light);

  const crackGroup = new THREE.Group();
  root.add(crackGroup);

  let heroGroup: THREE.Group | null = null;
  let heroKey = '';
  const bossGroup = buildModel(ENEMY_MODELS.badHacker);
  bossGroup.visible = false;
  root.add(bossGroup);

  type Mode = 'hidden' | 'preview' | 'room' | 'boss';
  let mode: Mode = 'hidden';

  function setHero(cls: HeroClass, look: HeroLook): THREE.Group {
    const key = `${cls}:${look.skin}:${look.hair}:${look.color}`;
    if (key !== heroKey || !heroGroup) {
      if (heroGroup) root.remove(heroGroup);
      heroGroup = buildModel(HERO_MODELS[cls]);
      applyLook(heroGroup, look);
      root.add(heroGroup);
      heroKey = key;
    }
    heroGroup.visible = true;
    return heroGroup;
  }

  function hideRooms(): void {
    rooms.forEach((r) => (r.visible = false));
    crackGroup.clear();
    bossGroup.visible = false;
  }

  stage.onFrame((t) => {
    const cam = stage.camera;
    if (mode === 'preview') {
      // pull back on tall/narrow windows so the hero is never cropped
      cam.position.set(0, 1.5, cam.aspect < 1 ? 3.6 / Math.max(cam.aspect, 0.4) : 3.6);
      cam.lookAt(0.2, 1.0, 0);
    } else if (mode === 'room') {
      cam.position.set(Math.sin(t * 0.15) * 0.6, 1.5, 5.4);
      cam.lookAt(0, 1.0, 0);
    } else if (mode === 'boss') {
      cam.position.set(Math.sin(t * 0.2) * 0.5, 1.6, 5.2);
      cam.lookAt(0, 1.2, 0);
    }
    if (heroGroup?.visible) {
      heroGroup.position.y = Math.sin(t * 2.2) * 0.02;
      if (mode === 'preview') heroGroup.rotation.y = Math.sin(t * 0.6) * 0.5;
      else heroGroup.rotation.y = 0.35 + Math.sin(t * 0.8) * 0.05;
    }
    if (bossGroup.visible) {
      bossGroup.position.y = 0.05 + Math.sin(t * 1.6) * 0.06;
      bossGroup.rotation.y = Math.sin(t * 0.7) * 0.25;
    }
  });

  const setCracks = (spots: SpotView[]): void => {
    crackGroup.clear();
    spots.forEach((s, i) => {
      if (s.decision === 'reported') return;
      const m = crackMaterial();
      if (s.decision === 'sold') {
        m.uniforms.uCore.value.setHex(PALETTE.red);
        m.uniforms.uEdge.value.setHex(0x7a0f20);
      }
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.5), m);
      // floats in front of the props so racks and desks never hide it
      mesh.position.set(-0.6 + i * 1.0, 1.2, -0.7);
      crackGroup.add(mesh);
    });
  };

  return {
    showPreview(cls, look) {
      mode = 'preview';
      hideRooms();
      const h = setHero(cls, look);
      h.scale.setScalar(1.9);
      h.position.x = 1.5;
      h.position.z = 0;
      light.position.set(1.5, 2.4, 2);
    },
    showRoom(room, hero, spots) {
      mode = 'room';
      hideRooms();
      getRoom(room).visible = true;
      light.color.setHex(ACCENT[room]);
      light.position.set(0, 2.2, 1.5);
      const h = setHero(hero.cls, hero.look);
      h.scale.setScalar(1.35);
      h.position.x = -1.5;
      h.position.z = 0.4;
      setCracks(spots);
    },
    showBoss(hero) {
      mode = 'boss';
      hideRooms();
      const h = setHero(hero.cls, hero.look);
      h.scale.setScalar(1.2);
      h.position.x = -2.0;
      h.position.z = 0.6;
      bossGroup.visible = true;
      bossGroup.scale.setScalar(1.9);
      bossGroup.position.set(1.1, 0, -0.2);
      light.color.setHex(PALETTE.red);
      light.position.set(1.1, 2.6, 1.5);
    },
    setCracks,
    hideAll() {
      mode = 'hidden';
      hideRooms();
      if (heroGroup) heroGroup.visible = false;
    },
  };
}
