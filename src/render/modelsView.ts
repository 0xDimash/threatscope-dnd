import * as THREE from 'three';
import { createStage } from './stage';
import { buildModel, ENEMY_MODELS, HERO_MODELS, applyLook } from './models';
import { PALETTE } from './palette';
import { getQuality, setQuality } from './quality';
import { crackMaterial, rimMaterial } from './fx';

/** Debug route #models: all 7 models rotating, an FPS counter and a Quality toggle. */
export function showModels(canvas: HTMLCanvasElement): void {
  const stage = createStage(canvas);
  stage.camera.position.set(0, 2.1, 9.6);
  stage.camera.lookAt(0, 0.7, 0);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.MeshStandardMaterial({ color: PALETTE.deepBlue, roughness: 0.9 }),
  );
  floor.rotation.x = -Math.PI / 2;
  stage.scene.add(floor);
  stage.scene.add(new THREE.GridHelper(60, 120, PALETTE.blue, PALETTE.deepBlue));

  const defs = [
    ...(Object.keys(HERO_MODELS) as Array<keyof typeof HERO_MODELS>).map((k) => HERO_MODELS[k]),
    ENEMY_MODELS.phishingBat,
    ENEMY_MODELS.ransomwareGolem,
    ENEMY_MODELS.passwordGoblin,
    ENEMY_MODELS.badHacker,
  ];
  const models = defs.map((def, i) => {
    const g = buildModel(def);
    g.position.set((i - 3) * 1.45, 0, 0);
    if (i < 3) applyLook(g, { skin: i, hair: i, color: i });
    stage.scene.add(g);
    return g;
  });

  // a weak-spot crack and a rim-glow shell, so the shaders show up here too
  const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.6), crackMaterial());
  crack.position.set(0, 1.0, -2.2);
  stage.scene.add(crack);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.9, 24, 16), rimMaterial());
  shell.position.set(0, 1.1, -3.4);
  stage.scene.add(shell);

  const hud = document.createElement('div');
  hud.style.cssText =
    'position:fixed;left:20px;bottom:16px;color:#8fe9ff;font:14px monospace;display:flex;gap:16px;align-items:center;z-index:5';
  const fps = document.createElement('span');
  const btn = document.createElement('button');
  btn.style.cssText = 'font:14px monospace;padding:4px 10px;cursor:pointer';
  const label = (): void => void (btn.textContent = `Quality: ${getQuality()}`);
  label();
  btn.onclick = () => {
    setQuality(getQuality() === 'high' ? 'low' : 'high');
    label();
  };
  hud.append(fps, btn);
  document.body.appendChild(hud);

  let frames = 0;
  let acc = 0;
  stage.onFrame((t, dt) => {
    models.forEach((m, i) => (m.rotation.y = t * 0.8 + i * 0.5));
    frames++;
    acc += dt;
    if (acc >= 0.5) {
      fps.textContent = `${Math.round(frames / acc)} fps`;
      frames = 0;
      acc = 0;
    }
  });
}
