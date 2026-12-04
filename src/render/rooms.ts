import * as THREE from 'three';
import type { HeroClass, RoomId } from '../core/types';
import type { HeroLook } from '../core/hero';
import { crackMaterial } from './fx';
import { applyLook, buildModel, ENEMY_MODELS, HERO_MODELS, type ModelDef } from './models';
import { PALETTE } from './palette';
import type { Stage } from './stage';
import { buildVoxelModel, VOXEL } from './voxel';
import { DOOR_HALF } from './walkLogic';

const ACCENT: Record<RoomId, number> = {
  reception: PALETTE.teal,
  server: PALETTE.violet,
  vault: PALETTE.amber,
  network: PALETTE.green,
};

/** Fog depth shared by the dungeon views (walk mode and the room scenes). */
export const DUNGEON_FOG = { near: 9.5, far: 32 } as const;

/** Warm key and cool fill: the pair every room is lit with. */
const KEY_WARM = 0xffc27a;
const FILL_COOL = 0x6f89e0;

const FLOOR_W = 40;
const FLOOR_D = 30;
const WALL_H = 22;
/** Doorway gap: 2 * DOOR_HALF wide (7 voxel columns), columns 16-22, rows 0-14. */
const DOOR_COLS = Math.round((2 * DOOR_HALF) / VOXEL);
const DOOR_FROM = 16;
const DOOR_TOP = 15;

/** A darker version of a colour, for trim that should not bloom. */
function dim(color: number): number {
  return new THREE.Color(color).multiplyScalar(0.45).getHex();
}

/** Cheap repeatable "random" so stones differ a little but never flicker. */
function hash(x: number, y: number): number {
  return Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
}

/** Flagstone floor. The network room gets a wooden drawbridge down the middle. */
function floor(accent: number, room: RoomId): THREE.Group {
  const rows: string[] = [];
  for (let z = 0; z < FLOOR_D; z++) {
    // the front edge gets a thin accent-coloured trim
    if (z === FLOOR_D - 1) {
      rows.push('e'.repeat(FLOOR_W));
      continue;
    }
    let row = '';
    for (let x = 0; x < FLOOR_W; x++) {
      if (room === 'network' && x >= 15 && x <= 24) {
        row += z % 3 === 0 ? 'p' : 'q'; // planks with gaps
      } else if (z % 6 === 0 || (x + (Math.floor(z / 6) % 2) * 4) % 8 === 0) {
        row += 'm'; // mortar between flagstones
      } else {
        row += hash(Math.floor(x / 4), Math.floor(z / 6)) > 0.5 ? 'a' : 'b';
      }
    }
    rows.push(row);
  }
  return buildVoxelModel(
    [rows],
    { a: 0x2a3560, b: 0x222c52, m: 0x151c38, e: dim(accent), p: 0x7a5530, q: 0x5e4125 },
    '',
  );
}

/** One row of the castle wall; a doorway leaves a gap in the low rows. */
export function wallRow(y: number, doorway: boolean): string {
  let row = '';
  for (let x = 0; x < FLOOR_W; x++) {
    if (doorway && y < DOOR_TOP && x >= DOOR_FROM && x < DOOR_FROM + DOOR_COLS) row += '.';
    else if (y === WALL_H - 1) row += x % 6 < 3 ? 'c' : '.';
    else if (y === WALL_H - 2) row += 'c';
    else if (y % 3 === 0) row += 'm';
    else if ((x + (Math.floor(y / 3) % 2) * 3) % 6 === 0) row += 'm';
    else row += hash(Math.floor((x + (Math.floor(y / 3) % 2) * 3) / 6), Math.floor(y / 3)) > 0.5 ? 'a' : 'b';
  }
  return row;
}

/** Castle wall: stone bricks, mortar lines and a notched top (crenellations). */
function backWall(accent: number, doorway: boolean): THREE.Group {
  const layers: string[][] = [];
  for (let y = 0; y < WALL_H; y++) layers.push([wallRow(y, doorway)]);
  return buildVoxelModel(layers, { a: 0x2d3a68, b: 0x25315c, m: 0x161d3a, c: dim(accent) }, '');
}

function sprite(
  rows: string[],
  palette: Record<string, number>,
  glow: string,
  depth: number,
): ModelDef {
  return { sprite: rows, depth, palette, glow };
}

/** A wooden rune cabinet with glowing crystals: the medieval "server". */
function rackDef(): ModelDef {
  const rows = ['...t...', '..ttt..', 'bbbbbbb'];
  for (let i = 0; i < 4; i++) rows.push('wkkkkkw', 'wgkvktw', 'wkkkkkw', 'bbbbbbb');
  return sprite(
    rows,
    { w: PALETTE.brown, b: 0x4a5578, k: PALETTE.dark, g: PALETTE.green, v: PALETTE.violet, t: PALETTE.teal },
    'gvt',
    5,
  );
}

/** Gatehouse table: candle and a parchment scroll. */
function deskDef(): ModelDef {
  return sprite(
    [
      '......a.......',
      '......c..pppp.',
      'llllllllllllll',
      'wwwwwwwwwwwwww',
      'ww..........ww',
      'ww..........ww',
    ],
    { a: PALETTE.amber, c: PALETTE.white, p: 0xe6d3a3, l: 0x8a6238, w: PALETTE.brown },
    'a',
    6,
  );
}

/** Raised portcullis gate: stone arch with iron bars. */
function gateDef(): ModelDef {
  const rows: string[] = [];
  for (let y = 0; y < 15; y++) {
    let row = '';
    for (let x = 0; x < 13; x++) {
      const inside = y <= 5 ? Math.hypot(x - 6, y - 5) <= 4.6 : x >= 2 && x <= 10;
      const edge = y <= 5 ? Math.hypot(x - 6, y - 5) <= 6.4 : x >= 1 && x <= 11;
      if (!edge) row += '.';
      else if (!inside) row += 'm';
      else row += x % 2 === 0 || y % 4 === 0 ? 'i' : 'k';
    }
    rows.push(row);
  }
  return sprite(rows, { m: 0x4a5578, i: 0x7f8db8, k: PALETTE.dark }, '', 3);
}

/** Dwarven vault door: bronze rim, glowing gold lock. */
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
      else if ((x === 0 || y === 0) && d < r - 2) row += 'i';
      else row += 'k';
    }
    rows.push(row);
  }
  return sprite(rows, { m: 0x9a7432, k: PALETTE.dark, a: PALETTE.amber, i: 0x4a5578 }, 'a', 3);
}

function chestDef(): ModelDef {
  return sprite(
    ['.wwwwwww.', 'wwwwwwwww', 'bbbbabbbb', 'wwwwwwwww', 'wwwwwwwww'],
    { w: PALETTE.brown, b: 0x4a5578, a: PALETTE.amber },
    'a',
    4,
  );
}

function coinsDef(): ModelDef {
  return sprite(['...a...', '..aaa..', '.aaaaa.', 'aaaaaaa'], { a: PALETTE.amber }, 'a', 3);
}

/** Stone pylon with a glowing signal crystal: the medieval network node. */
function pylonDef(): ModelDef {
  return sprite(
    ['...g...', '..ggg..', '.ggggg.', '..ggg..', '...m...', '..mmm..', '..mkm..', '.mmkmm.', 'mmmmmmm'],
    { m: 0x4a5578, k: PALETTE.dark, g: PALETTE.green },
    'g',
    4,
  );
}

function torchDef(): ModelDef {
  return sprite(['.a.', 'aaa', 'aaa', '.p.', '.p.', '.p.'], { a: PALETTE.amber, p: PALETTE.brown }, 'a', 2);
}

function bannerDef(accent: number): ModelDef {
  const rows = ['mmmmmmm'];
  for (let i = 0; i < 6; i++) rows.push('.ccccc.');
  rows.push('.cc.cc.', '.c...c.');
  return sprite(rows, { m: PALETTE.brown, c: new THREE.Color(accent).multiplyScalar(0.6).getHex() }, '', 2);
}

function place(g: THREE.Object3D, x: number, y: number, z: number, scale = 1): THREE.Object3D {
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  return g;
}

export function buildRoom(room: RoomId, opts?: { walk?: boolean }): THREE.Group {
  const walk = opts?.walk === true;
  const g = new THREE.Group();
  const accent = ACCENT[room];
  g.add(place(floor(accent, room), 0, 0, 0));
  const wall = place(backWall(accent, walk), 0, 0, -FLOOR_D * VOXEL * 0.5 - 0.05);
  wall.name = 'backWall';
  g.add(wall);
  const backZ = -1.1;
  const wallZ = -FLOOR_D * VOXEL * 0.5 + 0.02;
  // wall decorations: banners and torches
  const decor: THREE.Object3D[] = [];
  [-1.7, 1.7].forEach((x) => decor.push(place(buildModel(bannerDef(accent)), x, 1.0, wallZ)));
  [-1.2, 1.2].forEach((x) => decor.push(place(buildModel(torchDef()), x, 1.35, wallZ)));
  decor.forEach((d) => {
    d.name = 'wallDecor'; // castle.ts fades these together with the wall
    g.add(d);
  });
  if (room === 'reception') {
    // walk mode leaves the centre line clear for the doorway
    if (!walk) g.add(place(buildModel(gateDef()), -0.2, 0, backZ - 0.2));
    g.add(place(buildModel(deskDef()), 0.9, 0, backZ));
  } else if (room === 'server') {
    [-1.5, -0.8, 0.8, 1.5].forEach((x) => g.add(place(buildModel(rackDef()), x, 0, backZ)));
  } else if (room === 'vault') {
    if (!walk) g.add(place(buildModel(vaultDoorDef()), 0, 0.3, backZ + 0.2));
    g.add(place(buildModel(chestDef()), -1.45, 0, backZ + 0.1));
    g.add(place(buildModel(chestDef()), 1.45, 0, backZ + 0.1));
    g.add(place(buildModel(coinsDef()), 1.0, 0, backZ + 0.3));
  } else {
    [-1.3, 1.3].forEach((x) => g.add(place(buildModel(pylonDef()), x, 0, backZ)));
    if (!walk) g.add(place(buildModel(pylonDef()), 0, 0, backZ - 0.2));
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

  const key = new THREE.PointLight(KEY_WARM, 2.3, 10);
  key.position.set(0.4, 2.4, 1.6);
  const fill = new THREE.PointLight(FILL_COOL, 1.0, 12);
  fill.position.set(-1.6, 1.6, 0.4);
  root.add(key, fill);

  const fog = stage.scene.fog;
  const baseFog = fog instanceof THREE.Fog ? { near: fog.near, far: fog.far } : null;
  /** Deepens the fog for a dungeon view and restores it when we leave. */
  const setFog = (deep: boolean): void => {
    if (!(fog instanceof THREE.Fog) || !baseFog) return;
    fog.near = deep ? DUNGEON_FOG.near : baseFog.near;
    fog.far = deep ? DUNGEON_FOG.far : baseFog.far;
  };

  const crackGroup = new THREE.Group();
  root.add(crackGroup);

  let heroGroup: THREE.Group | null = null;
  let heroKey = '';
  const bossGroup = buildModel(ENEMY_MODELS.badHacker);
  bossGroup.visible = false;
  root.add(bossGroup);

  type Mode = 'hidden' | 'preview' | 'room' | 'boss';
  let mode: Mode = 'hidden';

  // ---- title-screen preview: framed to the window, and the hero reacts to the pointer ----
  const PREVIEW_DIST = 4.6;
  const canvas = stage.renderer.domElement;
  const pv = {
    unitH: 2, // hero height at scale 1
    unitMinY: 0,
    scale: 1,
    x: 1.2,
    baseY: 0,
    yaw: 0, // dragged rotation
    vel: 0,
    dragging: false,
    moved: 0,
    lastT: 0,
    idleSince: 0,
    mouse: 0, // pointer x in -1..1: the hero looks that way
    follow: 0,
    poke: -1,
    pokeSeed: 0,
  };
  const ray = new THREE.Raycaster();

  /** Size and place the hero so the whole figure fits and sits in the free area beside the menu. */
  function layoutPreview(aspect: number): void {
    const fov = (stage.camera.fov * Math.PI) / 180;
    const viewH = 2 * PREVIEW_DIST * Math.tan(fov / 2);
    const w = canvas.clientWidth || window.innerWidth;
    const narrow = w < 700 || aspect < 0.8;
    // fraction of the window height the hero may use
    const frac = narrow ? 0.24 : aspect < 1.3 ? 0.62 : 0.78;
    pv.scale = (frac * viewH) / pv.unitH;
    // the menu column takes the left side (see .title-column): centre the hero in what is left
    const fontPx = Math.min(20, Math.max(15, w * 0.0135));
    const colRight = narrow ? 0 : 0.03 * w + Math.min(0.46 * w, 34 * fontPx);
    const centreNdc = narrow ? 0 : ((colRight + w) / 2 / w) * 2 - 1;
    pv.x = centreNdc * (viewH / 2) * aspect;
    // feet below the middle of the view so the figure is centred vertically
    // on a phone the hero sits in a gap between the title and the menu, above the middle
    const centreY = narrow ? 1.0 + 0.28 * (viewH / 2) : 1.0;
    pv.baseY = centreY - (pv.unitH * pv.scale) / 2 - pv.unitMinY * pv.scale;
    key.position.x = pv.x;
  }

  const toNdcX = (clientX: number): number => (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
  window.addEventListener('pointermove', (e) => {
    pv.mouse = toNdcX(e.clientX);
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'preview') return;
    pv.dragging = true;
    pv.moved = 0;
    pv.vel = 0;
    canvas.setPointerCapture?.(e.pointerId);
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', (e) => {
    if (mode !== 'preview') return;
    canvas.style.cursor = pv.dragging ? 'grabbing' : 'grab';
    if (!pv.dragging) return;
    const d = e.movementX * 0.012;
    pv.moved += Math.abs(e.movementX) + Math.abs(e.movementY);
    pv.yaw += d;
    pv.vel = d * 60; // radians per second, kept after release
  });
  const release = (e: PointerEvent): void => {
    if (!pv.dragging) return;
    pv.dragging = false;
    canvas.style.cursor = mode === 'preview' ? 'grab' : '';
    pv.idleSince = pv.lastT;
    // a click without a drag: poke the hero if it was hit
    if (pv.moved < 5 && heroGroup) {
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)),
        stage.camera,
      );
      if (ray.intersectObject(heroGroup, true).length > 0) {
        pv.poke = pv.lastT;
        pv.pokeSeed += 1;
        window.dispatchEvent(new CustomEvent('hero-poke'));
      }
    }
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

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
    canvas.style.cursor = '';
    setFog(false);
    rooms.forEach((r) => (r.visible = false));
    crackGroup.clear();
    bossGroup.visible = false;
  }

  stage.onFrame((t) => {
    const cam = stage.camera;
    if (mode === 'preview') {
      layoutPreview(cam.aspect);
      cam.position.set(0, 1.0, PREVIEW_DIST);
      cam.lookAt(0, 1.0, 0);
    } else if (mode === 'room') {
      cam.position.set(Math.sin(t * 0.15) * 0.6, 1.5, 5.4);
      cam.lookAt(0, 1.0, 0);
    } else if (mode === 'boss') {
      cam.position.set(Math.sin(t * 0.2) * 0.5, 1.6, 5.2);
      cam.lookAt(0, 1.2, 0);
    }
    if (heroGroup?.visible) {
      if (mode === 'preview') {
        const dt = Math.min(0.05, t - pv.lastT);
        pv.lastT = t;
        if (!pv.dragging) {
          // let go: the spin eases out, then the hero drifts back to looking at the pointer
          pv.yaw += pv.vel * dt;
          pv.vel *= Math.pow(0.04, dt);
          if (Math.abs(pv.vel) < 0.05) pv.vel = 0;
          if (t - pv.idleSince > 2.5) pv.yaw *= Math.pow(0.35, dt); // unwind towards the front
        }
        pv.follow += (pv.mouse * 0.7 - pv.follow) * Math.min(1, dt * 4);
        let jump = 0;
        let spin = 0;
        if (pv.poke >= 0) {
          const p = (t - pv.poke) / 0.75;
          if (p >= 1) pv.poke = -1;
          else {
            jump = Math.sin(Math.PI * Math.min(1, p * 1.25)) * 0.32 * pv.scale;
            spin = (1 - Math.pow(1 - p, 3)) * Math.PI * 2;
          }
        }
        heroGroup.scale.setScalar(pv.scale);
        heroGroup.position.set(pv.x, pv.baseY + Math.sin(t * 2.2) * 0.02 + jump, 0);
        heroGroup.rotation.y = -0.25 + pv.follow + pv.yaw + spin;
      } else {
        heroGroup.position.y = Math.sin(t * 2.2) * 0.02;
        heroGroup.rotation.y = 0.35 + Math.sin(t * 0.8) * 0.05;
      }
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
      // measure the figure at scale 1, so the framing works for every class
      h.scale.setScalar(1);
      h.position.set(0, 0, 0);
      h.rotation.y = 0;
      h.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(h);
      pv.unitH = Math.max(0.5, box.max.y - box.min.y);
      pv.unitMinY = box.min.y;
      h.position.z = 0;
      key.position.set(pv.x, 2.4, 2);
      canvas.style.cursor = 'grab';
      fill.color.setHex(FILL_COOL);
      fill.position.set(-0.6, 1.6, 1.2);
    },
    showRoom(room, hero, spots) {
      mode = 'room';
      hideRooms();
      setFog(true);
      getRoom(room).visible = true;
      key.position.set(0.4, 2.4, 1.6);
      fill.color.setHex(FILL_COOL).lerp(new THREE.Color(ACCENT[room]), 0.35);
      fill.position.set(-1.6, 1.6, 0.4);
      const h = setHero(hero.cls, hero.look);
      h.scale.setScalar(1.35);
      h.position.x = -1.5;
      h.position.z = 0.4;
      setCracks(spots);
    },
    showBoss(hero) {
      mode = 'boss';
      hideRooms();
      setFog(true);
      const h = setHero(hero.cls, hero.look);
      h.scale.setScalar(1.2);
      h.position.x = -2.0;
      h.position.z = 0.6;
      bossGroup.visible = true;
      bossGroup.scale.setScalar(1.9);
      bossGroup.position.set(1.1, 0, -0.2);
      key.position.set(0.6, 2.6, 1.6);
      fill.color.setHex(FILL_COOL).lerp(new THREE.Color(PALETTE.red), 0.5);
      fill.position.set(1.4, 1.8, 1.0);
    },
    setCracks,
    hideAll() {
      mode = 'hidden';
      hideRooms();
      if (heroGroup) heroGroup.visible = false;
    },
  };
}
