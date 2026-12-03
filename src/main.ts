import * as THREE from 'three';
import { createAi } from './ai/roles';
import { loadFonts, showGlyphCheck } from './i18n/fonts';

const canvas = document.getElementById('game') as HTMLCanvasElement;

function startPlaceholder(): void {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setClearColor(0x070b16);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(2.5, 2, 3);
  camera.lookAt(0, 0, 0);

  // Placeholder voxel so we can see the renderer works in both the browser and Electron.
  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: 0x2de2e6 }),
  );
  scene.add(cube);

  function resize(): void {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  renderer.setAnimationLoop((t) => {
    cube.rotation.y = t / 1000;
    cube.rotation.x = t / 2500;
    renderer.render(scene, camera);
  });
}

if (location.hash === '#models') {
  void import('./render/modelsView').then((m) => m.showModels(canvas));
} else if (location.hash === '#glyphs') {
  void loadFonts().then(showGlyphCheck);
} else if (location.hash === '#cube') {
  startPlaceholder();
} else {
  // Offline until the AI bridge (Task 10) provides a transport.
  void import('./ui/game').then((m) => m.startGame(document.body, createAi(null)));
}
