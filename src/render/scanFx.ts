import * as THREE from 'three';
import { PALETTE } from './palette';

/** The hero is this close (in tiles) before a block starts to "run the AI". */
const RADIUS = 2.4;
const MAX_LIVE = 4;
const BLOCK_H = 0.6;

interface Live {
  group: THREE.Group;
  ring: THREE.Mesh;
  sweep: THREE.Mesh;
  sprite: THREE.Sprite;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  drawn: number;
  phase: number;
}

export interface ScanFx {
  root: THREE.Group;
  /** Call every frame with the hero's world position. */
  update(t: number, heroX: number, heroZ: number): void;
  dispose(): void;
}

const hex = (seed: number): string => {
  let s = seed >>> 0;
  let out = '';
  for (let i = 0; i < 6; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    out += (s >>> 24).toString(16).toUpperCase().padStart(2, '0') + ' ';
  }
  return out.trim();
};

function drawBadge(l: Live, t: number): void {
  const { ctx } = l;
  const w = 256;
  const h = 96;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(4, 8, 22, 0.86)';
  ctx.fillRect(4, 4, w - 8, h - 8);
  ctx.strokeStyle = '#2de2e6';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, w - 8, h - 8);
  // "AI" chip
  ctx.fillStyle = '#2de2e6';
  ctx.fillRect(14, 14, 44, 26);
  ctx.fillStyle = '#04101c';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('AI', 21, 34);
  // streaming hex, typed in as it "generates"
  const tick = Math.floor(t * 9 + l.phase * 7);
  const line = hex(tick);
  const shown = Math.min(line.length, ((tick * 5) % (line.length + 8)) + 1);
  ctx.fillStyle = '#d6f6ff';
  ctx.font = '17px monospace';
  ctx.fillText(line.slice(0, shown) + (tick % 2 ? '_' : ''), 68, 34);
  // progress bar that keeps filling
  const p = (t * 0.9 + l.phase) % 1;
  ctx.fillStyle = '#10305a';
  ctx.fillRect(14, 58, w - 28, 16);
  ctx.fillStyle = '#ffb020';
  ctx.fillRect(14, 58, (w - 28) * p, 16);
  l.tex.needsUpdate = true;
}

/** AI-style scan effects that wake up on the obstacle blocks the hero walks close to. */
export function createScanFx(cells: { x: number; z: number }[], blocks: THREE.InstancedMesh | null): ScanFx {
  const root = new THREE.Group();
  root.name = 'board-scan-fx';
  const live = new Map<number, Live>();
  const ringGeo = new THREE.RingGeometry(0.4, 0.5, 40);
  const sweepGeo = new THREE.PlaneGeometry(0.74, 0.74);
  const tint = new THREE.Color();
  if (blocks) for (let i = 0; i < cells.length; i++) blocks.setColorAt(i, tint.set(0xffffff));

  const make = (i: number): Live => {
    const group = new THREE.Group();
    group.position.set(cells[i].x, 0, cells[i].z);
    const glow = (opacity: number): THREE.MeshBasicMaterial =>
      new THREE.MeshBasicMaterial({
        color: PALETTE.teal,
        transparent: true,
        opacity,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
    const ring = new THREE.Mesh(ringGeo, glow(0));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = BLOCK_H + 0.02;
    const sweep = new THREE.Mesh(sweepGeo, glow(0));
    sweep.rotation.x = -Math.PI / 2;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    const tex = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, opacity: 0 }),
    );
    sprite.scale.set(2.0, 0.75, 1);
    sprite.position.y = BLOCK_H + 0.85;
    sprite.renderOrder = 10;
    group.add(ring, sweep, sprite);
    root.add(group);
    return { group, ring, sweep, sprite, ctx, tex, drawn: -1, phase: (i * 0.37) % 1 };
  };

  const strength = new Float32Array(cells.length);
  let colorsDirty = false;

  return {
    root,
    update(t, hx, hz) {
      if (typeof document === 'undefined') return; // headless (unit tests): no canvas
      // the few nearest blocks get the full effect
      const near: { i: number; d: number }[] = [];
      for (let i = 0; i < cells.length; i++) {
        const d = Math.hypot(cells[i].x - hx, cells[i].z - hz);
        if (d < RADIUS) near.push({ i, d });
      }
      near.sort((a, b) => a.d - b.d);
      const active = new Set(near.slice(0, MAX_LIVE).map((n) => n.i));

      for (let i = 0; i < cells.length; i++) {
        const d = Math.hypot(cells[i].x - hx, cells[i].z - hz);
        const target = active.has(i) ? Math.min(1, (RADIUS - d) / (RADIUS * 0.6)) : 0;
        const k = strength[i] + (target - strength[i]) * 0.2;
        if (Math.abs(k - strength[i]) > 0.001 || k > 0) {
          if (Math.abs(k - strength[i]) > 0.002 && blocks) {
            blocks.setColorAt(i, tint.setRGB(1 - k * 0.55, 1 - k * 0.05 + 0.15 * k, 1 + 0.2 * k));
            colorsDirty = true;
          }
        }
        strength[i] = k < 0.01 ? 0 : k;
        let fx = live.get(i);
        if (strength[i] === 0) {
          if (fx) fx.group.visible = false;
          continue;
        }
        fx ??= (live.set(i, make(i)), live.get(i) as Live);
        fx.group.visible = true;
        const s = strength[i];
        fx.ring.rotation.z = t * 2.4 + fx.phase * 6;
        fx.ring.scale.setScalar(1 + Math.sin(t * 5 + fx.phase * 6) * 0.06);
        (fx.ring.material as THREE.MeshBasicMaterial).opacity = 0.85 * s;
        const sweepP = (t * 1.5 + fx.phase) % 1;
        fx.sweep.position.y = 0.02 + sweepP * BLOCK_H;
        (fx.sweep.material as THREE.MeshBasicMaterial).opacity = 0.55 * s * (1 - sweepP * 0.6);
        (fx.sprite.material as THREE.SpriteMaterial).opacity = Math.min(1, s * 1.4);
        fx.sprite.position.y = BLOCK_H + 0.8 + s * 0.12 + Math.sin(t * 3 + fx.phase * 6) * 0.03;
        const frame = Math.floor(t * 12);
        if (frame !== fx.drawn) {
          fx.drawn = frame;
          drawBadge(fx, t);
        }
      }
      if (colorsDirty && blocks?.instanceColor) {
        blocks.instanceColor.needsUpdate = true;
        colorsDirty = false;
      }
    },
    dispose() {
      for (const fx of live.values()) {
        fx.tex.dispose();
        (fx.sprite.material as THREE.Material).dispose();
        (fx.ring.material as THREE.Material).dispose();
        (fx.sweep.material as THREE.Material).dispose();
      }
      ringGeo.dispose();
      sweepGeo.dispose();
      live.clear();
      root.removeFromParent();
    },
  };
}
