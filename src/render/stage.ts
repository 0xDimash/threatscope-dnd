import * as THREE from 'three';
import { FOG_COLOR, FX_SIMPLE, createFog, createParticles, updateFx } from './fx';
import { createPost, type Post } from './post';
import { PALETTE } from './palette';
import { getQuality, QUALITY, type Quality } from './quality';

export interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  post: Post;
  /** Runs before each render with (seconds, deltaSeconds). */
  onFrame(cb: (t: number, dt: number) => void): void;
  dispose(): void;
}

/**
 * Scene helper: renderer (ported from ThreatScope scene/renderer.ts), lights
 * (ported from scene/lights.ts, tinted), fog, particles and the post chain.
 */
export function createStage(canvas: HTMLCanvasElement): Stage {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  const pixelRatioFor = (q: Quality): number => Math.min(window.devicePixelRatio, q === 'low' ? 1 : 1.5);
  renderer.setPixelRatio(pixelRatioFor(getQuality()));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(PALETTE.bg, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(FOG_COLOR);
  scene.fog = createFog();

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 60);
  camera.position.set(0, 1.4, 5);
  camera.lookAt(0, 0.8, 0);

  const ambient = new THREE.AmbientLight(0x6f89e0, 0.95);
  const key = new THREE.DirectionalLight(0xdfe9ff, 1.8);
  key.position.set(4, 7, 5);
  const rim = new THREE.DirectionalLight(PALETTE.teal, 1.1);
  rim.position.set(-5, 3, -4);
  scene.add(ambient, key, rim);

  let particles: THREE.Points | null = null;
  const applyParticles = (q: Quality): void => {
    if (particles) {
      scene.remove(particles);
      particles.geometry.dispose();
      (particles.material as THREE.Material).dispose();
      particles = null;
    }
    const count = QUALITY[q].particles;
    if (count > 0) {
      particles = createParticles(count);
      scene.add(particles);
    }
  };
  applyParticles(getQuality());
  FX_SIMPLE.value = QUALITY[getQuality()].simpleFx ? 1 : 0;

  const post = createPost(renderer, scene, camera, QUALITY[getQuality()]);

  const onQuality = (e: Event): void => {
    const q = (e as CustomEvent<Quality>).detail;
    renderer.setPixelRatio(pixelRatioFor(q));
    applyParticles(q);
    FX_SIMPLE.value = QUALITY[q].simpleFx ? 1 : 0;
    resize();
  };
  window.addEventListener('quality-changed', onQuality);

  function resize(): void {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w < 1 || h < 1) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    post.setSize(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  const frameCbs: Array<(t: number, dt: number) => void> = [];
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = clock.getDelta();
    const t = clock.elapsedTime;
    updateFx(t);
    for (const cb of frameCbs) cb(t, dt);
    post.render(t);
  });

  return {
    renderer,
    scene,
    camera,
    post,
    onFrame: (cb) => void frameCbs.push(cb),
    dispose(): void {
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', resize);
      window.removeEventListener('quality-changed', onQuality);
      post.dispose();
      renderer.dispose();
    },
  };
}
