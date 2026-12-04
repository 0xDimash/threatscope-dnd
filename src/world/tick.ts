/** Pure world-tick maths for the open world. No Three.js, no DOM. */
import { rotateDir, stepOpen, type Blocker, type Vec2 } from '../render/walkLogic';
import { GATE_TRIGGER, NPC_POS } from './gen';

/** How close the hero must stand to the NPC to talk. */
export const TALK_REACH = 1.4;

export interface WorldTickIn {
  pos: Vec2;
  heading: number;
  dir: Vec2;
  running: boolean;
  dt: number;
  yaw: number;
  blockers: readonly Blocker[];
  gate: Vec2 | null;
}

export interface WorldTickOut {
  pos: Vec2;
  heading: number;
  moving: boolean;
  nearNpc: boolean;
  atGate: boolean;
}

const dist = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);

export function worldTick(i: WorldTickIn): WorldTickOut {
  const d = rotateDir(i.dir, i.yaw);
  const pos = stepOpen(i.pos, d, i.running, i.dt, i.blockers);
  const pressed = i.dir.x !== 0 || i.dir.z !== 0;
  return {
    pos,
    heading: pressed ? Math.atan2(-d.x, -d.z) : i.heading,
    moving: Math.hypot(pos.x - i.pos.x, pos.z - i.pos.z) > 1e-9,
    nearNpc: dist(pos, NPC_POS) <= TALK_REACH,
    atGate: i.gate !== null && dist(pos, i.gate) <= GATE_TRIGGER,
  };
}
