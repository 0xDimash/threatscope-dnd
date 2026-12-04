import { hash3, mulberry32 } from '../world/gen';

export const BOARD_SIZE = 9;
export const MAX_MARKS = 5;

export interface Cell {
  x: number;
  y: number;
}

export type Dir = 'up' | 'down' | 'left' | 'right';

/** A closed loop of adjacent cells; the token stands on path[i % path.length] on hop i. */
export interface Patrol {
  path: Cell[];
}

export interface Board {
  size: number;
  start: Cell;
  npc: Cell;
  gate: Cell;
  obstacles: Cell[];
  /** Always MAX_MARKS candidate cells; a mission uses the first N. */
  marks: Cell[];
  patrols: Patrol[];
}

const START: Cell = { x: 4, y: 8 };
const NPC: Cell = { x: 5, y: 7 };
const DIRS: Dir[] = ['up', 'down', 'left', 'right'];
const DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const key = (c: Cell): string => `${c.x},${c.y}`;
const manhattan = (a: Cell, b: Cell): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const inBounds = (size: number, c: Cell): boolean => c.x >= 0 && c.y >= 0 && c.x < size && c.y < size;

export const same = (a: Cell, b: Cell): boolean => a.x === b.x && a.y === b.y;

/** Chebyshev distance one or less. */
export const near = (a: Cell, b: Cell): boolean => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 1;

export function move(board: Board, from: Cell, dir: Dir): Cell {
  const d = DELTA[dir];
  const to = { x: from.x + d.x, y: from.y + d.y };
  if (!inBounds(board.size, to)) return from;
  if (board.obstacles.some((o) => same(o, to))) return from;
  if (same(board.npc, to)) return from;
  return to;
}

export function patrolCell(p: Patrol, hop: number): Cell {
  const n = p.path.length;
  return p.path[((hop % n) + n) % n];
}

export function reachable(board: Board): boolean {
  const blocked = new Set(board.obstacles.map(key));
  blocked.add(key(board.npc));
  const seen = new Set<string>([key(board.start)]);
  const queue: Cell[] = [board.start];
  while (queue.length > 0) {
    const c = queue.shift() as Cell;
    for (const dir of DIRS) {
      const d = DELTA[dir];
      const next = { x: c.x + d.x, y: c.y + d.y };
      if (!inBounds(board.size, next)) continue;
      const k = key(next);
      if (seen.has(k) || blocked.has(k)) continue;
      seen.add(k);
      queue.push(next);
    }
  }
  return board.marks.every((m) => seen.has(key(m))) && seen.has(key(board.gate));
}

export function generateBoard(seed: number): Board {
  const rng = mulberry32(hash3(seed, 5, 9));
  const size = BOARD_SIZE;
  const start = { ...START };
  const npc = { ...NPC };
  const all: Cell[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) all.push({ x, y });
  }

  const taken = new Set<string>([key(start), key(npc)]);
  const pickFree = (filter: (c: Cell) => boolean): Cell => {
    const options = all.filter((c) => !taken.has(key(c)) && filter(c));
    return options[Math.floor(rng() * options.length)];
  };

  const gate = pickFree((c) => manhattan(c, start) >= 6);
  taken.add(key(gate));

  const marks: Cell[] = [];
  for (let i = 0; i < MAX_MARKS; i++) {
    const mark = pickFree((c) => !near(c, start));
    marks.push(mark);
    taken.add(key(mark));
  }

  const target = 6 + Math.floor(rng() * 7);
  const candidates = all.filter((c) => !taken.has(key(c)) && !near(c, start) && !near(c, npc));
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const swap = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = swap;
  }
  const obstacles: Cell[] = [];
  for (const c of candidates) {
    if (obstacles.length >= target) break;
    obstacles.push(c);
    if (!reachable({ size, start, npc, gate, obstacles, marks, patrols: [] })) obstacles.pop();
  }

  const used = new Set<string>([
    ...obstacles.map(key),
    ...marks.map(key),
    key(start),
    key(npc),
    key(gate),
  ]);
  const patrolCount = 1 + Math.floor(rng() * 3);
  const patrols: Patrol[] = [];
  let attempts = 0;
  while (patrols.length < patrolCount && attempts < 500) {
    attempts++;
    const a = all[Math.floor(rng() * all.length)];
    const dir = DIRS[Math.floor(rng() * DIRS.length)];
    const d = DELTA[dir];
    const b = { x: a.x + d.x, y: a.y + d.y };
    const c = { x: a.x + d.x * 2, y: a.y + d.y * 2 };
    if (![a, b, c].every((p) => inBounds(size, p) && !used.has(key(p)))) continue;
    used.add(key(a));
    used.add(key(b));
    used.add(key(c));
    // A short line walked out and back is a loop of adjacent cells.
    patrols.push({ path: [a, b, c, b] });
  }

  return { size, start, npc, gate, obstacles, marks, patrols };
}
