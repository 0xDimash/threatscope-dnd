import { describe, expect, it } from 'vitest';
import {
  BOARD_SIZE,
  MAX_MARKS,
  generateBoard,
  move,
  near,
  patrolCell,
  reachable,
  same,
  type Board,
  type Cell,
} from './board';

const manhattan = (a: Cell, b: Cell): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const key = (c: Cell): string => `${c.x},${c.y}`;

describe('generateBoard', () => {
  it('is deterministic per seed and differs between seeds', () => {
    expect(generateBoard(42)).toEqual(generateBoard(42));
    const shapes = new Set(
      [0, 1, 2, 3, 4, 5, 6, 7, 8].map((seed) => JSON.stringify(generateBoard(seed))),
    );
    expect(shapes.size).toBeGreaterThan(1);
  });

  it('keeps start, npc, gate, marks and obstacles on distinct in-bounds cells', () => {
    for (let seed = 0; seed < 100; seed++) {
      const b = generateBoard(seed);
      const cells = [b.start, b.npc, b.gate, ...b.marks, ...b.obstacles];
      expect(new Set(cells.map(key)).size).toBe(cells.length);
      for (const c of cells) {
        expect(c.x).toBeGreaterThanOrEqual(0);
        expect(c.y).toBeGreaterThanOrEqual(0);
        expect(c.x).toBeLessThan(b.size);
        expect(c.y).toBeLessThan(b.size);
      }
      expect(b.size).toBe(BOARD_SIZE);
      expect(b.marks).toHaveLength(MAX_MARKS);
      expect(b.obstacles.length).toBeGreaterThanOrEqual(6);
      expect(b.obstacles.length).toBeLessThanOrEqual(12);
      expect(b.patrols.length).toBeGreaterThanOrEqual(1);
      expect(b.patrols.length).toBeLessThanOrEqual(3);
    }
  });

  it('places the start and npc where the board rules say', () => {
    const b = generateBoard(3);
    expect(b.start).toEqual({ x: 4, y: 8 });
    expect(b.npc).toEqual({ x: 5, y: 7 });
  });

  it('places the gate at least 6 steps from the start', () => {
    for (let seed = 0; seed < 100; seed++) {
      const b = generateBoard(seed);
      expect(manhattan(b.gate, b.start)).toBeGreaterThanOrEqual(6);
    }
  });

  it('every seed from 0 to 499 has marks and gate reachable', () => {
    for (let seed = 0; seed < 500; seed++) {
      expect(reachable(generateBoard(seed))).toBe(true);
    }
  });

  it('patrol paths are loops of adjacent walkable cells', () => {
    for (let seed = 0; seed < 100; seed++) {
      const b = generateBoard(seed);
      const blocked = new Set([...b.obstacles, b.npc].map(key));
      for (const p of b.patrols) {
        expect(p.path.length).toBeGreaterThanOrEqual(2);
        for (let i = 0; i < p.path.length; i++) {
          const a = p.path[i];
          const next = p.path[(i + 1) % p.path.length];
          expect(manhattan(a, next)).toBe(1);
          expect(blocked.has(key(a))).toBe(false);
        }
      }
    }
  });

  it('patrols never start on the start cell', () => {
    for (let seed = 0; seed < 100; seed++) {
      for (const p of generateBoard(seed).patrols) expect(same(p.path[0], generateBoard(seed).start)).toBe(false);
    }
  });
});

describe('move', () => {
  const open: Board = {
    size: 9,
    start: { x: 4, y: 8 },
    npc: { x: 5, y: 7 },
    gate: { x: 0, y: 0 },
    obstacles: [{ x: 4, y: 7 }],
    marks: [],
    patrols: [],
  };

  it('steps one cell in each direction on open ground', () => {
    expect(move(open, { x: 4, y: 4 }, 'up')).toEqual({ x: 4, y: 3 });
    expect(move(open, { x: 4, y: 4 }, 'down')).toEqual({ x: 4, y: 5 });
    expect(move(open, { x: 4, y: 4 }, 'left')).toEqual({ x: 3, y: 4 });
    expect(move(open, { x: 4, y: 4 }, 'right')).toEqual({ x: 5, y: 4 });
  });

  it('move stops at the edge, at obstacles and at the npc', () => {
    expect(move(open, { x: 0, y: 0 }, 'up')).toEqual({ x: 0, y: 0 });
    expect(move(open, { x: 0, y: 0 }, 'left')).toEqual({ x: 0, y: 0 });
    expect(move(open, { x: 8, y: 8 }, 'right')).toEqual({ x: 8, y: 8 });
    expect(move(open, { x: 8, y: 8 }, 'down')).toEqual({ x: 8, y: 8 });
    expect(move(open, { x: 4, y: 8 }, 'up')).toEqual({ x: 4, y: 8 });
    expect(move(open, { x: 5, y: 8 }, 'up')).toEqual({ x: 5, y: 8 });
  });
});

describe('patrolCell', () => {
  it('wraps around the path', () => {
    const p = { path: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 0 }] };
    expect(patrolCell(p, 0)).toEqual({ x: 0, y: 0 });
    expect(patrolCell(p, 3)).toEqual({ x: 1, y: 0 });
    expect(patrolCell(p, 4)).toEqual({ x: 0, y: 0 });
    expect(patrolCell(p, 5)).toEqual({ x: 1, y: 0 });
  });
});

describe('same and near', () => {
  it('same compares cells and near uses Chebyshev distance one', () => {
    expect(same({ x: 2, y: 3 }, { x: 2, y: 3 })).toBe(true);
    expect(same({ x: 2, y: 3 }, { x: 3, y: 3 })).toBe(false);
    expect(near({ x: 2, y: 3 }, { x: 2, y: 3 })).toBe(true);
    expect(near({ x: 2, y: 3 }, { x: 3, y: 4 })).toBe(true);
    expect(near({ x: 2, y: 3 }, { x: 4, y: 3 })).toBe(false);
  });
});
