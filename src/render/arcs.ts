import * as THREE from 'three';
import { FX_TIME } from './fx';
import { PALETTE } from './palette';

/**
 * A glowing arc between two points with a pulse running along it (the ricochet).
 * Idea ported from ThreatScope `viz/arcs.ts` (bezier arcs between assets); the code is new.
 */
export function createArc(
  from: THREE.Vector3,
  to: THREE.Vector3,
  height = 1.2,
  color: number = PALETTE.red,
): THREE.Mesh {
  const mid = from.clone().add(to).multiplyScalar(0.5);
  mid.y += height;
  const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
  const geo = new THREE.TubeGeometry(curve, 48, 0.035, 6, false);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: FX_TIME, uColor: { value: new THREE.Color(color) } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float p = fract(vUv.x * 1.0 - uTime * 0.55);
        float pulse = smoothstep(0.0, 0.12, p) * (1.0 - smoothstep(0.12, 0.4, p));
        gl_FragColor = vec4(uColor * (0.7 + pulse * 1.6), 0.28 + pulse * 0.72);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

export function disposeArc(m: THREE.Mesh): void {
  m.geometry.dispose();
  (m.material as THREE.Material).dispose();
}
