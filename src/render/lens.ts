import * as THREE from 'three';
import type { Overview, Severity } from '../core/threats';
import { ROOM_ORDER, type RoomId } from '../core/types';
import { t } from '../i18n';
import { createArc, disposeArc } from './arcs';
import type { Stage } from './stage';
import { buildVoxelModel, VOXEL } from './voxel';

/**
 * The ThreatScope Lens: the room you stand in, seen the way the real ThreatScope shows a city.
 * Pure black, white lines, white arcs. Rooms are assets, the outside world is an EXTERNAL node.
 */
const X: Record<RoomId, number> = { reception: -3.3, server: -1.1, vault: 1.1, network: 3.3 };
const EXTERNAL = new THREE.Vector3(0, 3.1, -1.6);
const MONO = '"SF Mono", "JetBrains Mono", Consolas, Menlo, monospace';
const FIRE_SECONDS = 2.4;

function label(lines: string[], inverted: boolean): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 360;
  c.height = 40 + lines.length * 44;
  const g = c.getContext('2d');
  if (g) {
    const fg = inverted ? '#000' : '#fff';
    g.fillStyle = inverted ? '#fff' : '#000';
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#fff';
    g.lineWidth = 3;
    g.strokeRect(2, 2, c.width - 4, c.height - 4);
    g.fillStyle = fg;
    g.textAlign = 'center';
    lines.forEach((line, i) => {
      g.font = `${i === 0 ? 700 : 500} ${i === 0 ? 32 : 26}px ${MONO}`;
      g.fillText(line.toUpperCase(), c.width / 2, 46 + i * 42, c.width - 20);
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  s.scale.set(1.75, (1.75 * c.height) / c.width, 1);
  s.renderOrder = 10;
  return s;
}

const WIRE = new THREE.LineBasicMaterial({ color: 0xffffff });

function wireBox(w: number, h: number, d: number): THREE.LineSegments {
  return new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), WIRE);
}

/** A room as a white asset: dark plate, a rack of white wire, brighter the riskier it is. */
function tile(risk: number): THREE.Group {
  const plate: string[] = [];
  for (let z = 0; z < 14; z++) plate.push('p'.repeat(14));
  const base = buildVoxelModel([plate], { p: 0x0c0c0c }, '');
  const grey = risk >= 50 ? 0xffffff : risk > 0 ? 0xb4b4b4 : 0x5a5a5a;
  const tower: string[][] = [];
  for (let y = 0; y < 5; y++) tower.push(Array.from({ length: 6 }, () => (y === 4 ? 'g'.repeat(6) : 'b'.repeat(6))));
  const top = buildVoxelModel(tower, { b: 0x202020, g: grey }, 'g');
  top.position.y = VOXEL;
  const rack = wireBox(0.74, 0.62, 0.74);
  rack.position.y = 0.42;
  const edge = wireBox(1.7, 0.02, 1.7);
  edge.position.y = 0.02;
  const g = new THREE.Group();
  g.add(base, top, rack, edge);
  return g;
}

/** The outside world: a white tetrahedron wireframe, like the real ThreatScope's external node. */
function externalNode(): THREE.Group {
  const geo = new THREE.EdgesGeometry(new THREE.TetrahedronGeometry(0.42));
  const g = new THREE.Group();
  g.add(new THREE.LineSegments(geo, WIRE));
  g.position.copy(EXTERNAL);
  return g;
}

export interface LensView {
  show(ov: Overview): void;
  highlight(rooms: RoomId[]): void;
  select(room: RoomId | null): void;
  fire(room: RoomId, severity: Severity): void;
  hide(): void;
}

const views = new WeakMap<Stage, LensView>();
const roomTop = (room: RoomId): THREE.Vector3 => new THREE.Vector3(X[room], 0.8, 0);

function create(stage: Stage): LensView {
  const root = new THREE.Group();
  root.visible = false;
  stage.scene.add(root);

  const tiles = new Map<RoomId, THREE.Group>();
  const labels = new Map<RoomId, THREE.Sprite>();
  const fixed: THREE.Mesh[] = [];
  const shots: { mesh: THREE.Mesh; until: number }[] = [];
  let ext: THREE.Group | null = null;
  let active = false;
  let now = 0;
  let highlighted = new Set<RoomId>();
  let saved: { bg: THREE.Scene['background']; fog: THREE.Scene['fog'] } | null = null;
  let overview: Overview | null = null;
  let selected: RoomId | null = null;

  const drop = (m: THREE.Mesh): void => {
    root.remove(m);
    disposeArc(m);
  };

  function clear(): void {
    root.children.slice().forEach((c) => root.remove(c));
    fixed.splice(0).forEach(disposeArc);
    shots.splice(0).forEach((s) => disposeArc(s.mesh));
    tiles.clear();
    labels.clear();
    ext = null;
  }

  function relabel(room: RoomId): void {
    if (!overview) return;
    const a = overview.rooms.find((r) => r.room === room);
    if (!a) return;
    const old = labels.get(room);
    if (old) {
      root.remove(old);
      old.material.map?.dispose();
      old.material.dispose();
    }
    const lines = [t(`room.${room}`), `${t(`lens.state.${a.state}`)} · ${a.risk}`];
    if (overview.here === room) lines.push(`▼ ${t('lens.here')}`);
    const l = label(lines, selected === room);
    l.position.set(X[room], 1.55, 0.2);
    labels.set(room, l);
    root.add(l);
  }

  stage.onFrame((time) => {
    if (!active) return;
    now = time;
    // back off on narrow windows so all four rooms stay in view
    const dist = 6.6 * Math.max(1, 1.78 / stage.camera.aspect);
    stage.camera.position.set(Math.sin(time * 0.12) * 0.8, 3.3 * (dist / 6.6), dist);
    stage.camera.lookAt(0, -0.2, 0);
    if (ext) ext.rotation.y = time * 0.8;
    tiles.forEach((g, room) => {
      const on = highlighted.has(room) || selected === room;
      g.scale.setScalar(on ? 1.08 + Math.sin(time * 6) * 0.05 : 1);
    });
    for (let i = shots.length - 1; i >= 0; i--) {
      if (time > shots[i].until) {
        drop(shots[i].mesh);
        shots.splice(i, 1);
      }
    }
  });

  return {
    show(ov) {
      clear();
      overview = ov;
      selected = null;
      active = true;
      root.visible = true;
      saved = { bg: stage.scene.background, fog: stage.scene.fog };
      stage.scene.background = new THREE.Color(0x000000);
      stage.scene.fog = new THREE.Fog(0x000000, 9, 24);
      ext = externalNode();
      root.add(ext);
      const ex = label([t('lens.external')], false);
      ex.position.set(EXTERNAL.x, EXTERNAL.y + 0.75, EXTERNAL.z);
      ex.scale.multiplyScalar(0.7);
      root.add(ex);
      for (const room of ROOM_ORDER) {
        const a = ov.rooms.find((r) => r.room === room);
        const g = tile(a?.risk ?? 0);
        g.position.set(X[room], 0, 0);
        tiles.set(room, g);
        root.add(g);
        relabel(room);
        // a steady arc from the outside to every room that still has an active threat
        if (a && a.active > 0) {
          const m = createArc(EXTERNAL.clone(), roomTop(room), 0.6, 0xffffff);
          fixed.push(m);
          root.add(m);
        }
      }
    },
    highlight(rooms) {
      highlighted = new Set(rooms);
    },
    select(room) {
      const prev = selected;
      selected = room;
      if (prev && prev !== room) relabel(prev);
      if (room) relabel(room);
    },
    fire(room, severity) {
      const m = createArc(EXTERNAL.clone(), roomTop(room), severity === 'critical' ? 1.4 : 0.9, 0xffffff);
      shots.push({ mesh: m, until: now + FIRE_SECONDS });
      root.add(m);
    },
    hide() {
      active = false;
      highlighted = new Set();
      root.visible = false;
      clear();
      if (saved) {
        stage.scene.background = saved.bg;
        stage.scene.fog = saved.fog;
        saved = null;
      }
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

export function showLens(stage: Stage, ov: Overview): void {
  viewOf(stage).show(ov);
}
export function highlightRooms(stage: Stage, rooms: RoomId[]): void {
  viewOf(stage).highlight(rooms);
}
export function selectLensRoom(stage: Stage, room: RoomId | null): void {
  viewOf(stage).select(room);
}
export function fireLensArc(stage: Stage, room: RoomId, severity: Severity): void {
  viewOf(stage).fire(room, severity);
}
export function hideLens(stage: Stage): void {
  viewOf(stage).hide();
}
