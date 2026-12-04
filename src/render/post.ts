import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { QUALITY, type Quality, type QualitySettings } from './quality';

// Colour grade + vignette (always on), scanlines and grain (only when enabled).
const FinishShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uScan: { value: 0 },
    uGrain: { value: 0 },
    uResolution: { value: new THREE.Vector2(1280, 720) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uScan;
    uniform float uGrain;
    uniform vec2 uResolution;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      // grade: cool shadows, warm highlights, slightly lifted contrast
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(c * vec3(0.92, 0.98, 1.1), c * vec3(1.06, 1.0, 0.94), smoothstep(0.35, 1.0, l));
      // vignette
      vec2 d = vUv - 0.5;
      c *= 1.0 - smoothstep(0.35, 0.85, length(d) * 1.15) * 0.65;
      // scanlines
      c *= 1.0 - uScan * 0.08 * (0.5 + 0.5 * sin(vUv.y * uResolution.y * 3.14159));
      // grain
      c += (hash(vUv * uResolution + uTime) - 0.5) * 0.05 * uGrain;
      gl_FragColor = vec4(c, 1.0);
    }
  `,
};

export interface Post {
  render(time: number): void;
  setSize(width: number, height: number): void;
  setQuality(q: Quality | QualitySettings): void;
  dispose(): void;
}

export function createPost(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  q: QualitySettings,
): Post {
  let composer: EffectComposer | null = null;
  let finish: ShaderPass | null = null;
  let fxaa: ShaderPass | null = null;
  let bloom: UnrealBloomPass | null = null;
  let width = 1280;
  let height = 720;
  let current = q;

  const applySize = (): void => {
    if (!composer) return;
    composer.setSize(width, height);
    bloom?.setSize(width * current.bloomScale, height * current.bloomScale);
    const ratio = renderer.getPixelRatio();
    fxaa?.material.uniforms.resolution.value.set(1 / (width * ratio), 1 / (height * ratio));
    finish?.material.uniforms.uResolution.value.set(width * ratio, height * ratio);
  };

  const build = (): void => {
    teardown();
    if (!current.post) return; // Low: no composer, render() draws the scene directly
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    if (current.bloom) {
      bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.45, 0.45, 0.8);
      composer.addPass(bloom);
    }
    finish = new ShaderPass(FinishShader);
    finish.material.uniforms.uScan.value = current.scanlines ? 1 : 0;
    finish.material.uniforms.uGrain.value = current.grain ? 1 : 0;
    composer.addPass(finish);
    composer.addPass(new OutputPass());
    fxaa = new ShaderPass(FXAAShader);
    composer.addPass(fxaa);
    applySize();
  };

  const teardown = (): void => {
    composer?.dispose();
    finish?.dispose();
    fxaa?.dispose();
    bloom?.dispose();
    composer = finish = fxaa = bloom = null;
  };

  const onChange = (e: Event): void => {
    const detail = (e as CustomEvent<Quality>).detail;
    if (detail in QUALITY) {
      current = QUALITY[detail];
      build();
    }
  };
  if (typeof window !== 'undefined') window.addEventListener('quality-changed', onChange);

  build();

  return {
    render(time: number): void {
      if (finish) finish.material.uniforms.uTime.value = time;
      if (composer) composer.render();
      else renderer.render(scene, camera);
    },
    setSize(w: number, h: number): void {
      if (w < 1 || h < 1) return;
      width = w;
      height = h;
      renderer.setSize(w, h, false);
      applySize();
    },
    setQuality(next: Quality | QualitySettings): void {
      current = typeof next === 'string' ? QUALITY[next] : next;
      build();
    },
    dispose(): void {
      if (typeof window !== 'undefined') window.removeEventListener('quality-changed', onChange);
      teardown();
    },
  };
}
