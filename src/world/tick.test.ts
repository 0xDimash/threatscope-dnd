import { describe, expect, it } from 'vitest';
import { HERO_RADIUS, type Blocker, type Vec2 } from '../render/walkLogic';
import { GATE_TRIGGER, NPC_POS } from './gen';
import { worldTick, type WorldTickIn } from './tick';

const base = (over: Partial<WorldTickIn> = {}): WorldTickIn => ({
  pos: { x: 0, z: 0 },
  heading: 1.23,
  dir: { x: 0, z: 0 },
  running: false,
  dt: 0.016,
  yaw: 0,
  blockers: [],
  gate: null,
  ...over,
});

describe('worldTick', () => {
  it('keeps the heading and does not move when dir is zero', () => {
    const pos: Vec2 = { x: 2, z: 3 };
    const out = worldTick(base({ pos, dir: { x: 0, z: 0 }, yaw: 2 }));
    expect(out.heading).toBe(1.23);
    expect(out.moving).toBe(false);
    expect(out.pos).toEqual(pos);
  });

  it('faces and moves toward -z for dir (0,-1) at yaw 0', () => {
    const out = worldTick(base({ dir: { x: 0, z: -1 } }));
    expect(out.heading).toBeCloseTo(0, 9);
    expect(out.pos.z).toBeLessThan(0);
    expect(out.pos.x).toBeCloseTo(0, 9);
  });

  it('moves toward -x for the same key at yaw PI/2', () => {
    const out = worldTick(base({ dir: { x: 0, z: -1 }, yaw: Math.PI / 2 }));
    expect(out.pos.x).toBeLessThan(0);
    expect(out.pos.z).toBeCloseTo(0, 9);
  });

  it('is not moving when pinned against a blocker', () => {
    const b: Blocker = { x: 0, z: -1, r: 0.5 };
    const pos: Vec2 = { x: 0, z: b.z + b.r + HERO_RADIUS };
    const out = worldTick(base({ pos, dir: { x: 0, z: -1 }, blockers: [b] }));
    expect(out.moving).toBe(false);
    expect(out.pos).toEqual(pos);
  });

  it('is nearNpc within TALK_REACH of NPC_POS but not 2 units away', () => {
    expect(worldTick(base({ pos: { x: NPC_POS.x, z: NPC_POS.z + 1.2 } })).nearNpc).toBe(true);
    expect(worldTick(base({ pos: { x: NPC_POS.x, z: NPC_POS.z + 2 } })).nearNpc).toBe(false);
  });

  it('is atGate within GATE_TRIGGER of the gate, and never without a gate', () => {
    const gate: Vec2 = { x: 5, z: 5 };
    expect(worldTick(base({ pos: { x: gate.x, z: gate.z + GATE_TRIGGER - 0.1 }, gate })).atGate).toBe(true);
    expect(worldTick(base({ pos: { x: gate.x, z: gate.z + GATE_TRIGGER + 0.1 }, gate })).atGate).toBe(false);
    expect(worldTick(base({ pos: { x: 5, z: 5 }, gate: null })).atGate).toBe(false);
  });
});
