import * as THREE from 'three';
import { PALETTE } from './palette';

/** Shared time uniform for every FX material. Call `updateFx(seconds)` once per frame. */
export const FX_TIME = { value: 0 };
/** 1 on Low graphics: cracks and rims draw flat, with no halo and no pulse. */
export const FX_SIMPLE = { value: 0 };
export function updateFx(seconds: number): void {
  FX_TIME.value = seconds;
}

export const FOG_COLOR = 0x08102a;

/** Fog tinted ThreatScope dark blue. */
export function createFog(): THREE.Fog {
  return new THREE.Fog(FOG_COLOR, 8, 26);
}

/** Drifting data motes. count 0 returns an empty Points object. Motion runs on the GPU. */
export function createParticles(count: number, spread = 8, height = 5): THREE.Points {
  const n = Math.max(0, Math.floor(count));
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (Math.random() - 0.5) * spread * 2;
    pos[i * 3 + 1] = Math.random() * height;
    pos[i * 3 + 2] = (Math.random() - 0.5) * spread * 2;
    seed[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: FX_TIME, uHeight: { value: height }, uColor: { value: new THREE.Color(PALETTE.teal) } },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uHeight;
      varying float vA;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + uTime * (0.08 + aSeed * 0.18), uHeight);
        p.x += sin(uTime * 0.4 + aSeed * 40.0) * 0.15;
        vA = smoothstep(0.0, 0.8, p.y) * (1.0 - smoothstep(uHeight - 1.0, uHeight, p.y));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (2.0 + aSeed * 3.0) * (6.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        gl_FragColor = vec4(uColor, vA * (1.0 - d * 2.0) * 0.7);
      }
    `,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return points;
}

/** Pulsing amber/red crack for a weak spot. Put it on a thin plane or box on a wall. */
export function crackMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: FX_TIME,
      uSimple: FX_SIMPLE,
      uCore: { value: new THREE.Color(PALETTE.amber) },
      uEdge: { value: new THREE.Color(PALETTE.red) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSimple;
      uniform vec3 uCore;
      uniform vec3 uEdge;
      varying vec2 vUv;
      void main() {
        // zig-zag crack running top to bottom
        float x = vUv.x - 0.5 + (abs(fract(vUv.y * 4.0) - 0.5) - 0.25) * 0.35 * (0.4 + vUv.y);
        float line = 1.0 - smoothstep(0.0, 0.035, abs(x));
        float halo = 1.0 - smoothstep(0.0, 0.16, abs(x));
        float pulse = mix(0.65 + 0.35 * sin(uTime * 3.0), 1.0, uSimple);
        halo *= 1.0 - uSimple;
        float fade = smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
        vec3 col = mix(uEdge, uCore, line);
        gl_FragColor = vec4(col * (line * 1.6 + halo * 0.5) * pulse, (line + halo * 0.5) * fade);
      }
    `,
  });
}

/** Fresnel rim glow, ported from ThreatScope scene/shaders.ts (shield shader), reduced to the rim. */
export function rimMaterial(color: number = PALETTE.teal, strength = 1): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: { uTime: FX_TIME, uColor: { value: new THREE.Color(color) }, uStrength: { value: strength } },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float fres = pow(1.0 - abs(dot(vNormal, vView)), 2.6);
        float breathe = 0.85 + 0.15 * sin(uTime * 2.0);
        gl_FragColor = vec4(uColor * (1.0 + fres), fres * 0.6 * uStrength * breathe);
      }
    `,
  });
}
