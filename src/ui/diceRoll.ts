import { t } from '../i18n';
import { el } from './dom';

/**
 * The d20 roll, drawn on top of the screen (not in the 3D scene, so no camera can hide it).
 * A numbered icosahedron glides in from the side, tumbles, lands on the number the game core
 * already rolled, the number pops out of it and flies to the side of the screen where it
 * stays for a few seconds, while the dice fades away.
 */
type Vec = [number, number, number];

const PHI = (1 + Math.sqrt(5)) / 2;
const VERTS: Vec[] = [
  [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
  [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
  [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
];
const FACES: [number, number, number][] = [
  [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
  [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
  [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
];

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: Vec): number => Math.hypot(a[0], a[1], a[2]);
const norm = (a: Vec): Vec => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** Rotation by `angle` around a unit axis, as a row-major 3x3. */
function axisAngle(axis: Vec, angle: number): number[] {
  const [x, y, z] = axis;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const k = 1 - c;
  return [
    c + x * x * k, x * y * k - z * s, x * z * k + y * s,
    y * x * k + z * s, c + y * y * k, y * z * k - x * s,
    z * x * k - y * s, z * y * k + x * s, c + z * z * k,
  ];
}

const mul = (a: number[], b: number[]): number[] => {
  const o: number[] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) o.push(a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]);
  }
  return o;
};

/** CSS matrix3d (column-major) from a row-major 3x3 plus a translation. */
const css = (m: number[], tx = 0, ty = 0, tz = 0): string =>
  `matrix3d(${m[0]},${m[3]},${m[6]},0,${m[1]},${m[4]},${m[7]},0,${m[2]},${m[5]},${m[8]},0,${tx},${ty},${tz},1)`;

const R = 92; // circumradius in px
const reduced = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

interface Face {
  frame: number[]; // row-major 3x3 whose columns are the face's x', y', z' axes
  normal: Vec;
  centre: Vec;
  edge: number;
}

function buildFaces(): Face[] {
  const verts = VERTS.map((v) => {
    const n = norm(v);
    return [n[0] * R, n[1] * R, n[2] * R] as Vec;
  });
  return FACES.map(([a, b, c]) => {
    const A = verts[a];
    const B = verts[b];
    const C = verts[c];
    const centre: Vec = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3, (A[2] + B[2] + C[2]) / 3];
    const z = norm(centre); // outward
    const up = norm(sub(A, centre)); // toward the apex
    const y: Vec = [-up[0], -up[1], -up[2]];
    const x = cross(y, z);
    return {
      frame: [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]],
      normal: z,
      centre,
      edge: len(sub(A, B)),
    };
  });
}

let faces: Face[] | null = null;

function makeDice(): HTMLElement {
  faces ??= buildFaces();
  const cube = el('div', 'd20');
  faces.forEach((f, i) => {
    const w = f.edge;
    const h = (w * Math.sqrt(3)) / 2;
    const face = el('div', 'd20-face');
    face.style.width = `${w}px`;
    face.style.height = `${h}px`;
    face.style.left = `${-w / 2}px`;
    face.style.top = `${(-h * 2) / 3}px`;
    face.style.transform = css(f.frame, f.centre[0], f.centre[1], f.centre[2]);
    face.style.filter = `brightness(${0.78 + ((i * 37) % 10) / 28})`; // a little facet shading
    face.append(el('span', '', String(i + 1)));
    cube.appendChild(face);
  });
  return cube;
}

const ease = (p: number): number => 1 - Math.pow(1 - p, 3);

export type RollKind = '' | 'crit' | 'fail';

/** Shows the roll. Resolves when the dice has landed and the number is on its way to the side. */
export function rollOverlay(root: HTMLElement, value: number, kind: RollKind = ''): Promise<void> {
  // one memo at a time
  document.querySelectorAll('.dice-memo, .dice-stage').forEach((n) => n.remove());
  const faceIndex = Math.min(20, Math.max(1, Math.round(value))) - 1;
  const memo = el('div', `dice-memo ${kind}`.trim());
  memo.setAttribute('role', 'status');
  memo.append(el('span', 'dice-memo-label', t('dice.rolled')), el('b', '', String(value)));
  memo.style.visibility = 'hidden';

  const stage = el('div', 'dice-stage');
  const holder = el('div', 'd20-holder');
  const cube = makeDice();
  holder.appendChild(cube);
  const pop = el('div', `dice-pop ${kind}`.trim(), String(value));
  stage.append(holder, pop);
  root.append(stage, memo);

  const land = faces![faceIndex].frame;
  // the face that shows `value` ends up facing the viewer, upright: that is the transpose
  const final = [land[0], land[3], land[6], land[1], land[4], land[7], land[2], land[5], land[8]];
  const axis = norm([0.6, 1, 0.35]);
  const startX = Math.max(window.innerWidth * 0.55, 320);
  const spinTurns = 5.5 * Math.PI;

  const setPose = (p: number): void => {
    const k = ease(p);
    const angle = spinTurns * Math.pow(1 - p, 2.2);
    const bounce = Math.abs(Math.sin(p * Math.PI * 3)) * (1 - p) * 70;
    const x = (1 - k) * startX;
    const scale = 0.55 + 0.45 * Math.min(1, p * 1.6);
    holder.style.transform = `translate3d(${x}px, ${-bounce}px, 0) scale(${scale})`;
    cube.style.transform = css(mul(axisAngle(axis, angle), final));
  };

  return new Promise<void>((resolve) => {
    const finish = (): void => {
      // the number pops out of the dice, then flies to the side and stays there
      memo.style.visibility = 'visible';
      const to = memo.querySelector('b')!.getBoundingClientRect();
      const from = pop.getBoundingClientRect();
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      const shrink = Math.max(0.2, to.height / Math.max(1, from.height));
      memo.animate([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], {
        duration: 400,
        delay: 450,
        easing: 'ease-out',
        fill: 'both',
      });
      pop.animate(
        [
          { transform: 'translate(-50%, -50%) scale(0.2)', opacity: 0, offset: 0 },
          { transform: 'translate(-50%, -50%) scale(1.35)', opacity: 1, offset: 0.3 },
          { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.5 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${shrink})`, opacity: 0.9, offset: 1 },
        ],
        { duration: 1000, easing: 'ease-in-out', fill: 'forwards' },
      );
      holder.animate(
        [
          { transform: holder.style.transform, opacity: 1 },
          { transform: `${holder.style.transform} translateY(-30px) scale(0.6)`, opacity: 0 },
        ],
        { duration: 700, delay: 650, easing: 'ease-in', fill: 'forwards' },
      );
      window.setTimeout(() => stage.remove(), 1700);
      memo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, delay: 5200, fill: 'forwards' });
      window.setTimeout(() => memo.remove(), 5900);
      window.setTimeout(resolve, 600);
    };

    if (reduced()) {
      setPose(1);
      window.setTimeout(finish, 250);
      return;
    }
    const t0 = performance.now();
    const TUMBLE = 1700;
    const step = (now: number): void => {
      if (!stage.isConnected) return resolve();
      const p = Math.min(1, (now - t0) / TUMBLE);
      setPose(p);
      if (p < 1) requestAnimationFrame(step);
      else window.setTimeout(finish, 350); // let the number sit on the dice for a beat
    };
    requestAnimationFrame(step);
  });
}
