import * as THREE from 'three';
import { createAi } from './ai/roles';
import { loadFonts, showGlyphCheck } from './i18n/fonts';
import { initTheme } from './render/theme';
import { t } from './i18n';
import { createLoading } from './ui/loading';
import { isFirstRun, show as showWelcome } from './ui/welcome';

initTheme();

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
} else if (location.hash === '#walk') {
  void Promise.all([import('./render/stage'), import('./render/castle')]).then(([s, c]) => {
    const stage = s.createStage(canvas);
    c.createCastle(stage).show(['reception', 'server', 'vault', 'network'], {
      cls: 'scout',
      look: { skin: 0, hair: 0, color: 0 },
    });
  });
} else {
  const loading = createLoading();
  // first visit: the welcome screen is up at once and the game loads behind it
  let welcomed: Promise<void> | undefined;
  if (isFirstRun()) {
    const ui = document.createElement('div');
    ui.id = 'ui';
    document.body.appendChild(ui);
    welcomed = new Promise<void>((resolve) => {
      showWelcome(ui, { onDone: resolve });
    });
    void loading.done();
  }
  loading.progress(0.1, t('loading.engine'));
  const game = import('./ui/game').then((m) => {
    loading.progress(0.5, t('loading.world'));
    return m;
  });
  const fonts = loadFonts().catch(() => undefined);
  void Promise.all([game, fonts])
    .then(([m]) => {
      loading.progress(0.85, t('loading.ready'));
      m.startGame(document.body, createAi(null), welcomed);
      return welcomed ? undefined : loading.done();
    })
    .catch(() => loading.done());
}
