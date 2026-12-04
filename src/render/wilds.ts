import * as THREE from 'three';
import type { HeroLook } from '../core/hero';
import type { HeroClass } from '../core/types';
import { chunkContent, chunkKey, chunkOf, GATE_KEEP_OUT, NPC_POS, SPAWN, type ChunkContent } from '../world/gen';
import { chunkPlan, MAX_BUILDS_PER_FRAME } from '../world/streaming';
import { applyLook, buildModel, buildRiggedHero, NPC_MODEL, updateWalkRig } from './models';
import { getQuality } from './quality';
import type { Stage } from './stage';
import { disposeVoxelModel } from './voxel';
import { buildChunk, disposeChunk } from './wildsChunks';
import { buildGate } from './wildsProps';
import { snapHeading, type Blocker, type Vec2 } from './walkLogic';

const CAM_DIST = 3.3;
const PITCH_DEFAULT = 0.4;
const PITCH_MIN = 0.12;
const PITCH_MAX = 1.0;
const DRAG_YAW = 0.006;
const DRAG_PITCH = 0.005;
const FOLLOW = 2.4;
const LOOK_FOLLOW = 5;
/** Pitch drifts back to the default while walking (per second). */
const PITCH_RECENTRE = 1.1;
/** Fog closes in around the wilds so the streaming edge stays hidden. */
const WILD_FOG_FAR = 22;
const NPC_RADIUS = 0.4;
/** The chunks around the hero are built by `show`; the rest stream in at MAX_BUILDS_PER_FRAME. */
const INITIAL_RADIUS = 1;

/** Keeps an angle in -PI..PI so the camera can orbit all the way round. */
const wrapPi = (a: number): number => {
  const turn = Math.PI * 2;
  return ((((a + Math.PI) % turn) + turn) % turn) - Math.PI;
};

export interface Wilds {
  show(opts: { seed: number; hero: { cls: HeroClass; look: HeroLook }; at: Vec2 }): void;
  hide(): void;
  moveHero(pos: Vec2, heading: number, walking: boolean): void;
  /** Places or removes the gate; reloads loaded chunks with the keep-out. */
  setGate(pos: Vec2 | null): void;
  /** Props of loaded chunks near the hero plus the NPC. */
  blockers(): readonly Blocker[];
  /** Camera yaw, 0 = straight behind (keys follow it). */
  readonly yaw: number;
  /** Turns the camera around the hero, in radians; wrapped to -PI..PI. */
  orbit(deltaYaw: number): void;
  readonly active: boolean;
}

export function createWilds(stage: Stage): Wilds {
  const root = new THREE.Group();
  root.name = 'wilds';
  root.visible = false;
  stage.scene.add(root);

  const fog = stage.scene.fog;
  let fogFar = fog instanceof THREE.Fog ? fog.far : 0;

  const chunks = new Map<string, THREE.Group>();
  const contents = new Map<string, ChunkContent>();
  let seed = 0;
  let density = 1;
  let gatePos: Vec2 | null = null;
  let gate: THREE.Group | null = null;

  const npc = buildModel(NPC_MODEL);
  npc.name = 'wilds-npc';
  npc.position.set(NPC_POS.x, 0, NPC_POS.z);
  // the model faces +z by default; turn it toward the village spawn
  npc.rotation.y = Math.atan2(SPAWN.x - NPC_POS.x, SPAWN.z - NPC_POS.z);
  root.add(npc);

  let heroGroup: THREE.Group | null = null;
  const heroPos = new THREE.Vector3();
  let on = false;
  let walkingNow = false;

  let blockersCache: Blocker[] = [];
  let blockersDirty = true;

  const keepOut = (): Array<{ x: number; z: number; r: number }> =>
    gatePos ? [{ x: gatePos.x, z: gatePos.z, r: GATE_KEEP_OUT }] : [];

  const addChunk = (cx: number, cz: number): boolean => {
    const key = chunkKey(cx, cz);
    if (chunks.has(key)) return false;
    const content = chunkContent(seed, cx, cz, { density, keepOut: keepOut() });
    const group = buildChunk(content);
    group.name = 'wilds-chunk';
    group.userData.cx = cx;
    group.userData.cz = cz;
    root.add(group);
    chunks.set(key, group);
    contents.set(key, content);
    blockersDirty = true;
    return true;
  };

  const dropChunk = (key: string): void => {
    const group = chunks.get(key);
    if (!group) return;
    root.remove(group);
    disposeChunk(group);
    chunks.delete(key);
    contents.delete(key);
    blockersDirty = true;
  };

  const clearChunks = (): void => {
    for (const key of [...chunks.keys()]) dropChunk(key);
  };

  const rebuildLoaded = (): void => {
    for (const key of [...chunks.keys()]) {
      const content = contents.get(key);
      dropChunk(key);
      if (content) addChunk(content.cx, content.cz);
    }
  };

  let yaw = 0;
  let pitch = PITCH_DEFAULT;
  let dragging = false;
  const desired = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  const smoothLook = new THREE.Vector3();

  stage.onFrame((_, dt) => {
    if (heroGroup) updateWalkRig(heroGroup, dt, walkingNow);
    if (!on) return;

    const here = chunkOf(heroPos.x, heroPos.z);
    const plan = chunkPlan(new Set(chunks.keys()), here.cx, here.cz);
    plan.unload.forEach(dropChunk);
    let budget = MAX_BUILDS_PER_FRAME;
    for (const c of plan.load) {
      if (budget <= 0) break;
      if (addChunk(c.cx, c.cz)) budget--;
    }

    // Chase camera: the player's yaw is kept; pitch eases back to the default while walking.
    const cam = stage.camera;
    const back = cam.aspect < 1 ? Math.min(2, 1 / cam.aspect) : 1;
    if (walkingNow && !dragging) {
      const r = 1 - Math.exp(-PITCH_RECENTRE * dt);
      pitch += (PITCH_DEFAULT - pitch) * r;
    }
    const dist = CAM_DIST * back;
    const horiz = Math.cos(pitch) * dist;
    desired.set(
      heroPos.x + Math.sin(yaw) * horiz,
      0.9 + Math.sin(pitch) * dist,
      heroPos.z + Math.cos(yaw) * horiz,
    );
    lookAt.set(heroPos.x, 0.9, heroPos.z);
    cam.position.lerp(desired, 1 - Math.exp(-FOLLOW * dt));
    smoothLook.lerp(lookAt, 1 - Math.exp(-LOOK_FOLLOW * dt));
    cam.lookAt(smoothLook);
  });

  const canvas = stage.renderer.domElement;
  canvas.addEventListener('pointerdown', (e) => {
    if (!on) return;
    dragging = true;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // synthetic events have no active pointer; dragging still works
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging || !on) return;
    yaw = wrapPi(yaw - e.movementX * DRAG_YAW);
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
    show(opts) {
      if (!on && fog instanceof THREE.Fog) fogFar = fog.far;
      seed = opts.seed;
      density = getQuality() === 'high' ? 1 : 0.6;

      clearChunks();
      if (heroGroup) {
        root.remove(heroGroup);
        disposeVoxelModel(heroGroup);
      }
      heroGroup = buildRiggedHero(opts.hero.cls);
      heroGroup.name = 'wilds-hero';
      applyLook(heroGroup, opts.hero.look);
      heroGroup.scale.setScalar(1.0);
      heroGroup.position.set(opts.at.x, 0, opts.at.z);
      heroGroup.rotation.y = Math.PI;
      root.add(heroGroup);

      heroPos.set(opts.at.x, 0, opts.at.z);
      walkingNow = false;
      on = true;
      root.visible = true;
      if (fog instanceof THREE.Fog) fog.far = WILD_FOG_FAR;

      const here = chunkOf(opts.at.x, opts.at.z);
      for (let dx = -INITIAL_RADIUS; dx <= INITIAL_RADIUS; dx++) {
        for (let dz = -INITIAL_RADIUS; dz <= INITIAL_RADIUS; dz++) addChunk(here.cx + dx, here.cz + dz);
      }

      // snap the chase camera instead of easing in from the dungeon
      yaw = 0;
      pitch = PITCH_DEFAULT;
      const back = stage.camera.aspect < 1 ? Math.min(2, 1 / stage.camera.aspect) : 1;
      desired.set(
        opts.at.x,
        0.9 + Math.sin(pitch) * CAM_DIST * back,
        opts.at.z + Math.cos(pitch) * CAM_DIST * back,
      );
      smoothLook.set(opts.at.x, 0.9, opts.at.z);
      stage.camera.position.copy(desired);
      stage.camera.lookAt(smoothLook);
    },

    hide() {
      on = false;
      root.visible = false;
      clearChunks();
      if (fog instanceof THREE.Fog) fog.far = fogFar;
    },

    moveHero(pos, heading, walking) {
      walkingNow = walking;
      heroPos.set(pos.x, 0, pos.z);
      if (!heroGroup) return;
      heroGroup.position.set(pos.x, 0, pos.z);
      heroGroup.rotation.y = Math.PI - snapHeading(heading);
    },

    setGate(pos) {
      if (gate) {
        root.remove(gate);
        disposeVoxelModel(gate);
        gate = null;
      }
      gatePos = pos ? { x: pos.x, z: pos.z } : null;
      if (pos) {
        gate = buildGate();
        gate.name = 'wilds-gate';
        gate.position.set(pos.x, 0, pos.z);
        root.add(gate);
      }
      rebuildLoaded();
    },

    blockers() {
      if (!blockersDirty) return blockersCache;
      const list: Blocker[] = [];
      contents.forEach((content) => {
        for (const p of content.props) list.push({ x: p.x, z: p.z, r: p.radius });
      });
      list.push({ x: NPC_POS.x, z: NPC_POS.z, r: NPC_RADIUS });
      blockersCache = list;
      blockersDirty = false;
      return blockersCache;
    },

    get yaw() {
      return yaw;
    },

    orbit(deltaYaw) {
      yaw = wrapPi(yaw + deltaYaw);
    },

    get active() {
      return on;
    },
  };
}
