import * as THREE from 'three';
import type { HeroLook } from '../core/hero';
import type { HeroClass, RoomId } from '../core/types';
import { crackMaterial } from './fx';
import { applyLook, buildModel, HERO_MODELS, type ModelDef } from './models';
import { PALETTE } from './palette';
import { buildRoom, type SpotView } from './rooms';
import type { Stage } from './stage';
import { buildVoxelModel, VOXEL } from './voxel';
import { chamberZ, ROOM_HALF_D, searchPoints, type Vec2 } from './walkLogic';

const FLOOR_W = 70; // 7 m
const FLOOR_D = 50; // 5 m
const WALL_H = 22;

/** A darker version of a colour, for trim that should not bloom. */
function dim(color: number): number {
  return new THREE.Color(color).multiplyScalar(0.45).getHex();
}

/** Cheap repeatable "random" so stones differ a little but never flicker. */
function hash(x: number, y: number): number {
  return Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
}

/** Flagstone courtyard in front of chamber 0 (z from +1.5 to +6.5). */
function courtyard(): THREE.Group {
  const rows: string[] = [];
  for (let z = 0; z < FLOOR_D; z++) {
    if (z === FLOOR_D - 1) {
      rows.push('e'.repeat(FLOOR_W));
      continue;
    }
    let row = '';
    for (let x = 0; x < FLOOR_W; x++) {
      if (z % 6 === 0 || (x + (Math.floor(z / 6) % 2) * 4) % 8 === 0) row += 'm';
      else row += hash(Math.floor(x / 4), Math.floor(z / 6)) > 0.5 ? 'a' : 'b';
    }
    rows.push(row);
  }
  const g = buildVoxelModel(
    [rows],
    { a: 0x2a3560, b: 0x222c52, m: 0x151c38, e: dim(PALETTE.teal) },
    '',
  );
  g.position.set(0, 0, ROOM_HALF_D + FLOOR_D * VOXEL * 0.5);
  return g;
}

/** Castle front around the gate opening, with crenellations along the top. */
function facade(): THREE.Group {
  const layers: string[][] = [];
  for (let y = 0; y < WALL_H; y++) {
    let row = '';
    for (let x = 0; x < FLOOR_W; x++) {
      const wx = (x - (FLOOR_W - 1) / 2) * VOXEL;
      const open = y < 15 ? Math.abs(wx) <= 0.5 : Math.hypot(wx, (y - 15) * VOXEL) <= 0.5;
      if (open) row += '.';
      else if (y === WALL_H - 1) row += x % 6 < 3 ? 'c' : '.';
      else if (y === WALL_H - 2) row += 'c';
      else if (y % 3 === 0) row += 'm';
      else row += (Math.floor(y / 3) + Math.floor(x / 6)) % 2 === 0 ? 'a' : 'b';
    }
    layers.push([row]);
  }
  const g = buildVoxelModel(
    layers,
    { a: 0x2d3a68, b: 0x25315c, m: 0x161d3a, c: dim(PALETTE.teal) },
    '',
  );
  g.position.set(0, VOXEL, ROOM_HALF_D + 0.05);
  return g;
}

function torchDef(): ModelDef {
  return {
    sprite: ['.a.', 'aaa', 'aaa', '.p.', '.p.', '.p.'],
    depth: 2,
    palette: { a: PALETTE.amber, p: PALETTE.brown },
    glow: 'a',
  };
}

function bannerDef(): ModelDef {
  return {
    sprite: ['mmmmmmm', '.ccccc.', '.ccccc.', '.ccccc.', '.ccccc.', '.cc.cc.', '.c...c.'],
    depth: 2,
    palette: { m: PALETTE.brown, c: dim(PALETTE.teal) },
    glow: '',
  };
}

function portcullisDef(): ModelDef {
  const rows: string[] = [];
  for (let y = 17; y >= 0; y--) {
    let row = '';
    for (let x = 0; x < 13; x++) row += x % 3 === 0 || y === 17 || y % 6 === 0 ? 'i' : '.';
    rows.push(row);
  }
  return { sprite: rows, depth: 2, palette: { i: 0x7f8db8 }, glow: '' };
}

/** Disposes materials of a room group; the voxel geometry is shared and kept. */
function disposeRoom(g: THREE.Object3D): void {
  g.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) {
      (o.material as THREE.Material).dispose();
      o.dispose();
    }
  });
}

/** Disposes a group we built here (crack planes and their shader materials). */
function disposeLocal(g: THREE.Object3D): void {
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      (o.material as THREE.Material).dispose();
      o.geometry.dispose();
    }
  });
}

export interface Castle {
  /** Builds chambers 0..n-1, hero in the courtyard at {x:0, z:5}. */
  show(route: RoomId[], hero: { cls: HeroClass; look: HeroLook }): void;
  hide(): void;
  /** Heading in radians, 0 = facing -z. */
  moveHero(pos: Vec2, heading: number, walking: boolean): void;
  /** Cracks for found spots, glowing search markers for the unfound ones. */
  setSpots(index: number, found: SpotView[], unfound: number): void;
  /** Lowers a portcullis at chamber index's front line. */
  closeBehind(index: number): void;
  /** Camera angle around the hero in radians; 0 is straight behind. Movement keys follow it. */
  readonly yaw: number;
  /** Hide the castle and stop steering the camera (the Lens view uses the stage meanwhile). */
  suspend(on: boolean): void;
  readonly active: boolean;
}

const CAM_DIST = 3.3;
const PITCH_DEFAULT = 0.4;
const PITCH_MIN = 0.12;
const PITCH_MAX = 1.0;
const YAW_MAX = 1.4;
const DRAG_YAW = 0.006;
const DRAG_PITCH = 0.005;
/** How fast the camera catches up with the hero (per second): low = it trails behind. */
const FOLLOW = 2.4;
const LOOK_FOLLOW = 5;
/** While walking the camera drifts back to straight behind the hero at this rate (per second). */
const RECENTRE = 1.1;
/** A wall starts fading this far before the hero reaches it, so it is clear by the time the camera swings through. */
const FADE_LEAD = 0.3;
/** Opacity right after the hero enters; it then drops to zero over FADE_RANGE units of walking. */
const FADE_START = 0.9;
const FADE_RANGE = 2.4;

/** Sets one opacity on every material under an object (instanced voxel meshes). */
function setOpacity(obj: THREE.Object3D, opacity: number): void {
  obj.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m) => {
      m.transparent = opacity < 0.999;
      m.opacity = opacity;
      m.depthWrite = opacity >= 0.999;
    });
  });
}

export function createCastle(stage: Stage): Castle {
  const root = new THREE.Group();
  root.visible = false;
  stage.scene.add(root);

  const facadeGroup = facade();
  root.add(courtyard(), facadeGroup);
  // the gate wall and what hangs on it fade out together once the hero is inside
  const gateWall: THREE.Object3D[] = [facadeGroup];
  [-2.3, 2.3].forEach((x) => {
    const torch = buildModel(torchDef());
    torch.position.set(x, 1.2, ROOM_HALF_D + 0.22);
    root.add(torch);
    gateWall.push(torch);
  });
  const banner = buildModel(bannerDef());
  banner.position.set(0, 1.7, ROOM_HALF_D + 0.22);
  root.add(banner);
  gateWall.push(banner);

  const light = new THREE.PointLight(PALETTE.amber, 2.2, 10);
  light.position.set(0, 2.2, 4);
  root.add(light);

  const chambers = new Map<number, THREE.Group>();
  const spotGroups = new Map<number, THREE.Group>();
  const portcullis = new Map<number, THREE.Group>();
  const closing: Array<{ group: THREE.Group; t: number }> = [];

  let heroGroup: THREE.Group | null = null;
  const heroPos = new THREE.Vector3(0, 0, 5);
  let on = false;
  let suspended = false;
  let yaw = 0;
  let pitch = PITCH_DEFAULT;
  let dragging = false;
  let walkingNow = false;
  const opacities = new Map<THREE.Object3D, number>();
  /** Eases an object toward a target opacity and only touches materials while it changes. */
  const fadeTo = (obj: THREE.Object3D, target: number, dt: number): void => {
    const cur = opacities.get(obj) ?? 1;
    if (Math.abs(cur - target) < 0.02) {
      if (cur !== target) {
        opacities.set(obj, target);
        setOpacity(obj, target);
        obj.visible = target > 0.03;
      }
      return;
    }
    const next = cur + (target - cur) * (1 - Math.exp(-8 * dt));
    opacities.set(obj, next);
    setOpacity(obj, next);
    obj.visible = next > 0.03;
  };

  const desired = new THREE.Vector3();
  const lookAt = new THREE.Vector3(0, 0.9, 5);
  const smoothLook = new THREE.Vector3(0, 0.9, 5);

  const placePortcullis = (index: number): THREE.Group => {
    const g = buildModel(portcullisDef());
    g.position.set(0, 1.85, chamberZ(index) + ROOM_HALF_D + 0.06);
    root.add(g);
    portcullis.set(index, g);
    return g;
  };

  stage.onFrame((_, dt) => {
    // portcullis drop
    for (let i = closing.length - 1; i >= 0; i--) {
      const c = closing[i];
      c.t += dt;
      c.group.position.y = 1.85 - Math.min(1, c.t / 0.4) * 1.95;
      if (c.t >= 0.4) closing.splice(i, 1);
    }
    if (!on || suspended) return;
    // The wall the hero came through fades out, so the camera can trail well behind him
    // without a wall in the way (and the portcullis behind him disappears).
    const inChamber = heroPos.z < ROOM_HALF_D;
    /** Opacity of a wall at depth `wz`: solid until the hero reaches it, 90% as he enters, then gradually less. */
    const wallTarget = (wz: number): number => {
      const d = wz - heroPos.z; // how far past the wall the hero is
      if (d <= -FADE_LEAD) return 1;
      const left = 1 - Math.min(1, (d + FADE_LEAD) / FADE_RANGE);
      // Blending is in linear light and every wall is a few cubes deep, so a plain ramp looks solid
      // until the very end. Ramp what the eye sees evenly and curve it down to a real opacity.
      return Math.pow(FADE_START * left, 3.4);
    };
    gateWall.forEach((o) => fadeTo(o, wallTarget(ROOM_HALF_D), dt));
    chambers.forEach((g, i) => {
      const t = wallTarget(chamberZ(i) - ROOM_HALF_D);
      g.children.forEach((child) => {
        if (child.name === 'backWall' || child.name === 'wallDecor') fadeTo(child, t, dt);
      });
    });
    // the portcullis hangs in the wall in front of its chamber and fades with it
    portcullis.forEach((g, i) => fadeTo(g, wallTarget(chamberZ(i) + ROOM_HALF_D), dt));

    // Follow camera: mostly straight behind the hero. It trails a little, and while the hero
    // walks it drifts back behind him after being dragged around with the mouse.
    const cam = stage.camera;
    const back = cam.aspect < 1 ? Math.min(2, 1 / cam.aspect) : 1;
    if (walkingNow && !dragging) {
      const r = 1 - Math.exp(-RECENTRE * dt);
      yaw -= yaw * r;
      pitch += (PITCH_DEFAULT - pitch) * r;
    }
    const dist = CAM_DIST * back;
    const horiz = Math.cos(pitch) * dist;
    const side = inChamber ? 3.4 : 5;
    desired.set(
      Math.min(side, Math.max(-side, heroPos.x + Math.sin(yaw) * horiz)),
      Math.max(0.5, Math.min(3.2, 0.9 + Math.sin(pitch) * dist)),
      Math.min(12, heroPos.z + Math.cos(yaw) * horiz),
    );
    lookAt.set(heroPos.x, 0.9, heroPos.z);
    cam.position.lerp(desired, 1 - Math.exp(-FOLLOW * dt));
    smoothLook.lerp(lookAt, 1 - Math.exp(-LOOK_FOLLOW * dt));
    cam.lookAt(smoothLook);
    light.position.set(heroPos.x, 2.0, heroPos.z + 0.4);
  });

  // Mouse: hold a button and drag to orbit the camera around the hero.
  const canvas = stage.renderer.domElement;
  canvas.addEventListener('pointerdown', (e) => {
    if (!on || suspended) return;
    dragging = true;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // not an active pointer (synthetic event): dragging still works without capture
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    yaw = Math.max(-YAW_MAX, Math.min(YAW_MAX, yaw - e.movementX * DRAG_YAW));
    pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, pitch + e.movementY * DRAG_PITCH));
  });
  const stopDrag = (): void => {
    dragging = false;
  };
  canvas.addEventListener('pointerup', stopDrag);
  canvas.addEventListener('pointercancel', stopDrag);
  canvas.addEventListener('contextmenu', (e) => {
    if (on) e.preventDefault();
  });

  return {
    show(route, hero) {
      chambers.forEach((g) => {
        root.remove(g);
        disposeRoom(g);
      });
      spotGroups.forEach((g) => {
        root.remove(g);
        disposeLocal(g);
      });
      portcullis.forEach((g) => {
        root.remove(g);
        disposeRoom(g);
      });
      chambers.clear();
      spotGroups.clear();
      portcullis.clear();
      closing.length = 0;
      if (heroGroup) {
        root.remove(heroGroup);
        disposeRoom(heroGroup);
      }

      route.forEach((room, i) => {
        const g = buildRoom(room, { walk: true });
        g.position.z = chamberZ(i);
        root.add(g);
        chambers.set(i, g);
      });

      heroGroup = buildModel(HERO_MODELS[hero.cls]);
      applyLook(heroGroup, hero.look);
      heroGroup.scale.setScalar(1.0);
      heroGroup.position.set(0, 0, 5);
      heroGroup.rotation.y = Math.PI;
      root.add(heroGroup);

      heroPos.set(0, 0, 5);
      on = true;
      suspended = false;
      opacities.clear();
      gateWall.forEach((o) => {
        setOpacity(o, 1);
        o.visible = true;
      });
      root.visible = true;

      // snap the chase camera and its look target instead of easing in from the old scene
      yaw = 0;
      pitch = PITCH_DEFAULT;
      desired.set(0, 0.9 + Math.sin(pitch) * CAM_DIST, 5 + Math.cos(pitch) * CAM_DIST * (stage.camera.aspect < 1 ? Math.min(2, 1 / stage.camera.aspect) : 1));
      smoothLook.set(0, 0.9, 5);
      stage.camera.position.copy(desired);
      stage.camera.lookAt(smoothLook);
    },

    suspend(v) {
      suspended = v;
      root.visible = on && !v;
    },

    hide() {
      on = false;
      root.visible = false;
    },

    moveHero(pos, nextHeading, walking) {
      walkingNow = walking;
      heroPos.set(pos.x, 0, pos.z);
      if (!heroGroup) return;
      heroGroup.position.set(pos.x, 0, pos.z);
      heroGroup.rotation.y = Math.PI - nextHeading;
    },

    setSpots(index, found, unfound) {
      if (!chambers.has(index)) return;
      const old = spotGroups.get(index);
      if (old) {
        root.remove(old);
        disposeLocal(old);
      }
      const g = new THREE.Group();
      root.add(g);
      spotGroups.set(index, g);

      // one x per weak spot, split into found (crack on the back wall) and the rest (markers)
      const xs = searchPoints(index, found.length + unfound);
      found.forEach((spot, i) => {
        if (spot.decision === 'reported') return;
        const m = crackMaterial();
        if (spot.decision === 'sold') {
          m.uniforms.uCore.value.setHex(PALETTE.red);
          m.uniforms.uEdge.value.setHex(0x7a0f20);
        }
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.5), m);
        mesh.position.set(xs[i]?.x ?? -0.6 + i * 1.0, 1.2, chamberZ(index) - 0.7);
        g.add(mesh);
      });
      xs.slice(found.length).forEach((p) => {
        const m = crackMaterial();
        m.uniforms.uEdge.value.setHex(PALETTE.amber);
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.2), m);
        mesh.position.set(p.x, 1.0, p.z);
        g.add(mesh);
      });
    },

    closeBehind(index) {
      if (!chambers.has(index) || portcullis.has(index)) return;
      const g = placePortcullis(index);
      closing.push({ group: g, t: 0 });
    },

    get yaw() {
      return yaw;
    },

    get active() {
      return on;
    },
  };
}
