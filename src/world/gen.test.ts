import { describe, expect, it } from 'vitest';
import {
  CHUNK_SIZE,
  GATE_KEEP_OUT,
  GATE_TRIGGER,
  NPC_POS,
  SPAWN,
  chunkCentre,
  chunkContent,
  chunkKey,
  chunkOf,
  exitPoint,
  gatePlacement,
  parseKey,
} from './gen';

const dist = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

describe('chunkContent', () => {
  it('is deterministic for the same seed and chunk, and differs between seeds', () => {
    expect(chunkContent(1, 3, -2)).toEqual(chunkContent(1, 3, -2));
    let differs = false;
    for (let cx = 1; cx <= 6; cx++) {
      for (let cz = 1; cz <= 6; cz++) {
        if (JSON.stringify(chunkContent(1, cx, cz)) !== JSON.stringify(chunkContent(2, cx, cz))) differs = true;
      }
    }
    expect(differs).toBe(true);
  });

  it('the village chunk is fixed, has a campfire and a hut, and keeps spawn and the NPC clear', () => {
    const a = chunkContent(1, 0, 0);
    expect(chunkContent(2, 0, 0).props).toEqual(a.props);
    expect(chunkContent(3, 0, 0).props).toEqual(a.props);
    expect(a.props.some((p) => p.kind === 'campfire')).toBe(true);
    expect(a.props.some((p) => p.kind === 'hut')).toBe(true);
    for (const p of a.props) {
      expect(dist(p, SPAWN)).toBeGreaterThanOrEqual(p.radius + 0.3);
      expect(dist(p, NPC_POS)).toBeGreaterThanOrEqual(p.radius + 0.3);
    }
  });

  it('keeps props inside their chunk and never overlapping each other', () => {
    for (let cx = -5; cx <= 5; cx++) {
      for (let cz = -5; cz <= 5; cz++) {
        if (cx === 0 && cz === 0) continue;
        const c = chunkContent(42, cx, cz);
        const centre = chunkCentre(cx, cz);
        for (const p of c.props) {
          expect(Math.abs(p.x - centre.x)).toBeLessThanOrEqual(CHUNK_SIZE / 2);
          expect(Math.abs(p.z - centre.z)).toBeLessThanOrEqual(CHUNK_SIZE / 2);
        }
        for (let i = 0; i < c.props.length; i++) {
          for (let j = i + 1; j < c.props.length; j++) {
            expect(dist(c.props[i], c.props[j])).toBeGreaterThanOrEqual(c.props[i].radius + c.props[j].radius);
          }
        }
      }
    }
  });

  it('respects keep-out circles and the density option', () => {
    const keepOut = [{ x: 30, z: 30, r: 5 }];
    for (let cx = 2; cx <= 3; cx++) {
      for (let cz = 2; cz <= 3; cz++) {
        for (const p of chunkContent(9, cx, cz, { keepOut }).props) {
          expect(dist(p, keepOut[0])).toBeGreaterThanOrEqual(keepOut[0].r);
        }
      }
    }
    expect(chunkContent(9, 4, 4, { density: 0 }).props).toHaveLength(0);
    let full = 0;
    let half = 0;
    for (let i = 1; i <= 20; i++) {
      full += chunkContent(5, i, 3, { density: 1 }).props.length;
      half += chunkContent(5, i, 3, { density: 0.5 }).props.length;
    }
    expect(half).toBeLessThan(full);
  });
});

describe('chunk coordinates', () => {
  it('chunk (0,0) is centred on the origin', () => {
    expect(chunkOf(0, 0)).toEqual({ cx: 0, cz: 0 });
    expect(chunkOf(CHUNK_SIZE / 2 + 0.01, 0)).toEqual({ cx: 1, cz: 0 });
    expect(chunkOf(-CHUNK_SIZE / 2 - 0.01, 0)).toEqual({ cx: -1, cz: 0 });
  });

  it('chunkCentre of the chunk a point is in is within half a chunk of that point', () => {
    for (const [x, z] of [[0, 0], [17.3, -44.1], [-90, 3.5], [5.99, -5.99]]) {
      const { cx, cz } = chunkOf(x, z);
      const c = chunkCentre(cx, cz);
      expect(Math.abs(c.x - x)).toBeLessThanOrEqual(CHUNK_SIZE / 2);
      expect(Math.abs(c.z - z)).toBeLessThanOrEqual(CHUNK_SIZE / 2);
    }
  });

  it('keys round-trip', () => {
    expect(parseKey(chunkKey(-3, 7))).toEqual({ cx: -3, cz: 7 });
  });
});

describe('gate placement', () => {
  it('is 40 to 60 units from the origin point and deterministic', () => {
    for (let seed = 0; seed < 200; seed++) {
      const g = gatePlacement(seed, NPC_POS);
      const d = dist(g, NPC_POS);
      expect(d).toBeGreaterThanOrEqual(40);
      expect(d).toBeLessThanOrEqual(60);
      expect(gatePlacement(seed, NPC_POS)).toEqual(g);
    }
  });

  it('the exit point is clear of props and closer to the village than the gate', () => {
    for (let seed = 0; seed < 20; seed++) {
      const gate = gatePlacement(seed, NPC_POS);
      const exit = exitPoint(gate);
      expect(dist(exit, gate)).toBeCloseTo(GATE_TRIGGER + 1.5, 6);
      expect(dist(exit, { x: 0, z: 0 })).toBeLessThan(dist(gate, { x: 0, z: 0 }));
      const { cx, cz } = chunkOf(exit.x, exit.z);
      const keepOut = [{ x: gate.x, z: gate.z, r: GATE_KEEP_OUT }];
      for (const p of chunkContent(seed, cx, cz, { keepOut }).props) {
        expect(dist(p, exit)).toBeGreaterThanOrEqual(p.radius + 0.25);
      }
    }
  });
});
