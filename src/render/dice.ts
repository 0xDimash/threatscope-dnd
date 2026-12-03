import * as THREE from 'three';
import { PALETTE } from './palette';
import type { Stage } from './stage';

export interface Dice {
  /**
   * Spins the d20 and lands it. The number is NOT decided here: the caller passes the
   * roll the game core already made. Resolves when the dice has landed.
   */
  roll(onLand?: () => void): Promise<void>;
  hide(): void;
}

const SPIN_SECONDS = 1.3;

export function createDice(stage: Stage): Dice {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.3, 0),
    new THREE.MeshStandardMaterial({
      color: 0x0e6e73,
      emissive: 0x0a3a3d,
      emissiveIntensity: 1,
      flatShading: true,
      roughness: 0.35,
    }),
  );
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(body.geometry),
    new THREE.LineBasicMaterial({ color: PALETTE.teal }),
  );
  group.add(body, edges);
  group.visible = false;
  stage.scene.add(group);

  let elapsed = 0;
  let active = false;
  let done: (() => void) | null = null;
  const spin = new THREE.Vector3(7, 9, 5);

  stage.onFrame((_t, dt) => {
    if (!active) return;
    elapsed += dt;
    const k = Math.min(1, elapsed / SPIN_SECONDS);
    const slow = 1 - k * k; // spin slows down as it lands
    group.rotation.x += spin.x * dt * slow;
    group.rotation.y += spin.y * dt * slow;
    group.rotation.z += spin.z * dt * slow;
    const bounce = Math.abs(Math.sin(k * Math.PI * 3)) * (1 - k) * 0.9;
    group.position.set(0.3, 1.25 + bounce, 1.6 - (1 - k) * 0.4);
    if (k >= 1) {
      active = false;
      group.scale.setScalar(1.25);
      done?.();
      done = null;
    }
  });

  return {
    roll(onLand) {
      return new Promise<void>((resolve) => {
        elapsed = 0;
        active = true;
        group.visible = true;
        group.scale.setScalar(1);
        done = () => {
          onLand?.();
          resolve();
        };
      });
    },
    hide() {
      active = false;
      group.visible = false;
    },
  };
}
