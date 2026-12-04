import * as THREE from 'three';
import type { LensFacts } from '../ai/schemas';
import { ROOM_ORDER, type RoomId } from '../core/types';
import { t } from '../i18n';
import { createArc, disposeArc } from './arcs';
import { PALETTE } from './palette';
import type { Stage } from './stage';
import { buildVoxelModel, VOXEL } from './voxel';

const X: Record<RoomId, number> = { reception: -3.3, server: -1.1, vault: 1.1, network: 3.3 };

function riskColor(risk: number): number {
  if (risk >= 50) return PALETTE.red;
  if (risk > 0) return PALETTE.amber;
  return PALETTE.teal;
}

function label(lines: string[], color: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = lines[2] ? 160 : 120;
  const g = c.getContext('2d');
  if (g) {
    g.textAlign = 'center';
    g.fillStyle = 'rgba(5,10,30,0.8)';
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = color;
    g.lineWidth = 6;
    g.strokeRect(3, 3, c.width - 6, c.height - 6);
    g.fillStyle = '#e8f1ff';
    g.font = '700 34px "Noto Sans", sans-serif';
    g.fillText(lines[0], c.width / 2, 48, c.width - 20);
    g.fillStyle = color;
    g.font = '700 38px "Noto Sans", sans-serif';
    g.fillText(lines[1], c.width / 2, 98, c.width - 20);
    if (lines[2]) {
      g.fillStyle = '#ffb020';
      g.font = '700 26px "Noto Sans", sans-serif';
      g.fillText(lines[2], c.width / 2, 142, c.width - 20);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  s.scale.set(1.7, lines[2] ? 0.85 : 0.64, 1);
  return s;
}

/** A room as a glowing tile with a small tower. The colour says how risky it is. */
function tile(risk: number): THREE.Group {
  const color = riskColor(risk);
  const plate: string[] = [];
  for (let z = 0; z < 14; z++) plate.push('p'.repeat(14));
  const base = buildVoxelModel([plate], { p: 0x14224a }, '');
  const tower: string[][] = [];
  for (let y = 0; y < 5; y++) tower.push(Array.from({ length: 6 }, () => (y === 4 ? 'g'.repeat(6) : 'b'.repeat(6))));
  const top = buildVoxelModel(tower, { b: 0x1f3170, g: color }, 'g');
  top.position.y = VOXEL;
  const rim = buildVoxelModel([[`${'r'.repeat(14)}`]], { r: color }, 'r');
  rim.position.set(0, 0, 0.7 + VOXEL * 0.5);
  const g = new THREE.Group();
  g.add(base, top, rim);
  return g;
}

export interface LensView {
  show(facts: LensFacts): void;
  highlight(rooms: RoomId[]): void;
  hide(): void;
}

const views = new WeakMap<Stage, LensView>();

function create(stage: Stage): LensView {
  const root = new THREE.Group();
  root.visible = false;
  stage.scene.add(root);

  const tiles = new Map<RoomId, THREE.Group>();
  const arcs: THREE.Mesh[] = [];
  let active = false;
  let highlighted = new Set<RoomId>();

  function clear(): void {
    root.children.slice().forEach((c) => root.remove(c));
    arcs.splice(0).forEach(disposeArc);
    tiles.clear();
  }

  stage.onFrame((time) => {
    if (!active) return;
    // back off on narrow windows so all four rooms stay in view
    const dist = 6.6 * Math.max(1, 1.78 / stage.camera.aspect);
    stage.camera.position.set(Math.sin(time * 0.12) * 0.8, 3.3 * (dist / 6.6), dist);
    stage.camera.lookAt(0, 0.4, 0);
    tiles.forEach((g, room) => {
      const on = highlighted.has(room);
      g.scale.setScalar(on ? 1.08 + Math.sin(time * 6) * 0.07 : 1);
    });
  });

  return {
    show(facts) {
      clear();
      active = true;
      root.visible = true;
      for (const room of ROOM_ORDER) {
        const info = facts.rooms.find((r) => r.room === room);
        const risk = info?.risk ?? 0;
        const g = tile(risk);
        g.position.set(X[room], 0, 0);
        tiles.set(room, g);
        root.add(g);
        const l = label([t(`room.${room}`), `${t('lens.risk')}: ${risk}`, ...(facts.heirs?.includes(room) ? [t('lens.heir')] : [])], `#${riskColor(risk).toString(16).padStart(6, '0')}`);
        l.position.set(X[room], 1.5, 0.2);
        root.add(l);
      }
      for (const arc of facts.arcs) {
        const a = new THREE.Vector3(X[arc.from], 0.7, 0);
        const b = new THREE.Vector3(X[arc.to], 0.7, 0);
        const m = createArc(a, b, 1.1);
        arcs.push(m);
        root.add(m);
      }
    },
    highlight(rooms) {
      highlighted = new Set(rooms);
    },
    hide() {
      active = false;
      highlighted = new Set();
      root.visible = false;
      clear();
    },
  };
}

function viewOf(stage: Stage): LensView {
  let v = views.get(stage);
  if (!v) {
    v = create(stage);
    views.set(stage, v);
  }
  return v;
}

/** The dungeon dims, rooms glow by risk, arcs are drawn between rooms per `facts.arcs`. */
export function showLens(stage: Stage, facts: LensFacts): void {
  viewOf(stage).show(facts);
}

export function highlightRooms(stage: Stage, rooms: RoomId[]): void {
  viewOf(stage).highlight(rooms);
}

export function hideLens(stage: Stage): void {
  viewOf(stage).hide();
}
