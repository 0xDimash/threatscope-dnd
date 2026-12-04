import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { chunkOf, NPC_POS, SPAWN } from '../world/gen';
import type { Stage } from './stage';
import { createWilds } from './wilds';

const HERO = { cls: 'scout' as const, look: { skin: 0, hair: 0, color: 0 } };
const AT = { x: 0, z: 0 };

/** A stage-shaped stub: scene with fog, one camera, and a frame list we can run by hand. */
function makeStage(): {
  stage: Stage;
  scene: THREE.Scene;
  frames: Array<(t: number, dt: number) => void>;
} {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x101020, 5, 60);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 60);
  const canvas = {
    addEventListener: (): void => {},
    setPointerCapture: (): void => {},
  } as unknown as HTMLCanvasElement;
  const frames: Array<(t: number, dt: number) => void> = [];
  const stage = {
    scene,
    camera,
    renderer: { domElement: canvas },
    onFrame: (cb: (t: number, dt: number) => void): void => void frames.push(cb),
  } as unknown as Stage;
  return { stage, scene, frames };
}

function runFrames(frames: Array<(t: number, dt: number) => void>, count: number): void {
  for (let i = 0; i < count; i++) {
    for (const cb of [...frames]) cb(i / 60, 1 / 60);
  }
}

function chunksIn(scene: THREE.Scene): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  scene.traverse((o) => {
    if (o.name === 'wilds-chunk') out.push(o);
  });
  return out;
}

function namedIn(scene: THREE.Scene, name: string): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  scene.traverse((o) => {
    if (o.name === name) out.push(o);
  });
  return out;
}

describe('createWilds', () => {
  it('shows the hero and the 5 by 5 chunks around them', () => {
    const { stage, scene, frames } = makeStage();
    const wilds = createWilds(stage);
    wilds.show({ seed: 7, hero: HERO, at: AT });
    runFrames(frames, 10);

    expect(wilds.active).toBe(true);
    expect(namedIn(scene, 'wilds-hero').length).toBe(1);
    const chunks = chunksIn(scene);
    expect(chunks.length).toBe(25);
    expect(chunks.some((c) => c.userData.cx === 0 && c.userData.cz === 0)).toBe(true);
  });

  it('hide restores the fog, goes inactive and removes every chunk', () => {
    const { stage, scene, frames } = makeStage();
    const far = (scene.fog as THREE.Fog).far;
    const wilds = createWilds(stage);
    wilds.show({ seed: 7, hero: HERO, at: AT });
    runFrames(frames, 10);
    expect((scene.fog as THREE.Fog).far).toBe(22);

    wilds.hide();
    expect(wilds.active).toBe(false);
    expect((scene.fog as THREE.Fog).far).toBe(far);
    expect(chunksIn(scene).length).toBe(0);
  });

  it('streams chunks after a long move, drops far ones and keeps the hero chunk', () => {
    const { stage, scene, frames } = makeStage();
    const wilds = createWilds(stage);
    wilds.show({ seed: 7, hero: HERO, at: AT });
    runFrames(frames, 10);

    wilds.moveHero({ x: 60, z: 0 }, Math.PI / 2, true);
    runFrames(frames, 40);

    const chunks = chunksIn(scene);
    const heroChunk = chunkOf(60, 0);
    expect(chunks.length).toBeLessThanOrEqual(49);
    expect(chunks.some((c) => c.userData.cx === heroChunk.cx && c.userData.cz === heroChunk.cz)).toBe(true);
    expect(chunks.some((c) => c.userData.cx === 0 && c.userData.cz === 0)).toBe(false);
  });

  it('places exactly one gate and removes it again', () => {
    const { stage, scene, frames } = makeStage();
    const wilds = createWilds(stage);
    wilds.show({ seed: 7, hero: HERO, at: AT });
    runFrames(frames, 10);

    wilds.setGate({ x: 18, z: 18 });
    expect(namedIn(scene, 'wilds-gate').length).toBe(1);
    expect(chunksIn(scene).length).toBe(25);

    wilds.setGate(null);
    expect(namedIn(scene, 'wilds-gate').length).toBe(0);
  });

  it('blocks the NPC and both village huts at the start', () => {
    const { stage, frames } = makeStage();
    const wilds = createWilds(stage);
    wilds.show({ seed: 7, hero: HERO, at: AT });
    runFrames(frames, 10);

    const blockers = wilds.blockers();
    const at = (x: number, z: number): { x: number; z: number; r: number } | undefined =>
      blockers.find((b) => Math.hypot(b.x - x, b.z - z) < 1e-6);

    expect(at(NPC_POS.x, NPC_POS.z)?.r).toBe(0.4);
    expect(at(-4, -3)).toBeTruthy();
    expect(at(4.5, -4.5)).toBeTruthy();
  });

  it('keeps the camera yaw the player chose while the hero walks', () => {
    const { stage, frames } = makeStage();
    const wilds = createWilds(stage);
    wilds.show({ seed: 7, hero: HERO, at: AT });
    wilds.orbit(0.9);

    wilds.moveHero({ x: 0, z: -2 }, 0, true);
    runFrames(frames, 120);

    expect(wilds.yaw).toBeCloseTo(0.9, 9);
  });

  it('orbits by key and wraps at PI instead of clamping', () => {
    const { stage } = makeStage();
    const wilds = createWilds(stage);
    wilds.show({ seed: 7, hero: HERO, at: AT });

    wilds.orbit(2.2);
    expect(wilds.yaw).toBeCloseTo(2.2, 9); // beyond the old 1.4 clamp

    wilds.orbit(1.2); // 3.4 wraps to 3.4 - 2PI
    expect(wilds.yaw).toBeCloseTo(2.2 + 1.2 - Math.PI * 2, 9);
    expect(wilds.yaw).toBeGreaterThan(-Math.PI);
    expect(wilds.yaw).toBeLessThanOrEqual(Math.PI);
  });

  it('turns the NPC toward the village spawn', () => {
    const { stage, scene, frames } = makeStage();
    const wilds = createWilds(stage);
    wilds.show({ seed: 7, hero: HERO, at: AT });
    runFrames(frames, 1);

    const npc = namedIn(scene, 'wilds-npc')[0];
    expect(npc.rotation.y).toBeCloseTo(Math.atan2(SPAWN.x - NPC_POS.x, SPAWN.z - NPC_POS.z), 9);
  });

  it('never adds the same object to the scene twice across a long walk', () => {
    const { stage, scene, frames } = makeStage();
    const wilds = createWilds(stage);
    wilds.show({ seed: 7, hero: HERO, at: AT });
    runFrames(frames, 10);

    for (let i = 0; i < 500; i++) {
      wilds.moveHero({ x: i * 0.2, z: Math.sin(i * 0.05) * 2 }, i * 0.01, true);
      runFrames(frames, 1);
      const all: THREE.Object3D[] = [];
      scene.traverse((o) => {
        if (o !== scene) all.push(o);
      });
      expect(new Set(all).size).toBe(all.length);
    }
    expect(wilds.active).toBe(true);
  });
});
