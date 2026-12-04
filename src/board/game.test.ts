import { describe, expect, it } from 'vitest';
import { MAX_HP } from './rules';
import type { Board } from './board';
import { createBoardGame } from './game';

const T0 = 10;

const board = (over: Partial<Board> = {}): Board => ({
  size: 9,
  start: { x: 4, y: 8 },
  npc: { x: 0, y: 0 },
  gate: { x: 4, y: 0 },
  obstacles: [],
  marks: [
    { x: 4, y: 4 },
    { x: 3, y: 4 },
    { x: 2, y: 2 },
    { x: 1, y: 1 },
    { x: 8, y: 8 },
  ],
  patrols: [],
  ...over,
});

describe('press', () => {
  it('a perfect press moves the hero one cell', () => {
    const game = createBoardGame(board(), T0, () => 0.5);
    const out = game.press('up', T0);
    expect(out).toMatchObject({
      type: 'hop',
      judgement: 'perfect',
      from: { x: 4, y: 8 },
      to: { x: 4, y: 7 },
      blocked: false,
    });
    expect(game.hero).toEqual({ x: 4, y: 7 });
  });

  it('a miss in the village changes nothing and runs no save', () => {
    const game = createBoardGame(board(), T0, () => 0);
    const before = game.run;
    const out = game.press('up', T0 + 0.3);
    expect(out).toEqual({ type: 'miss', save: null, down: false, run: before });
    expect(game.hero).toEqual({ x: 4, y: 8 });
    expect(game.run).toEqual(before);
  });

  it('a miss on a mission does not move and may cost hp', () => {
    const game = createBoardGame(board(), T0, () => 0);
    game.setMission(1);
    const out = game.press('up', T0 + 0.3);
    expect(out.type).toBe('miss');
    if (out.type !== 'miss') throw new Error('expected a miss');
    expect(out.save?.roll).toBe(1);
    expect(out.run.hp).toBe(MAX_HP - 1);
    expect(game.hero).toEqual({ x: 4, y: 8 });
  });

  it('a blocked hop keeps the hero in place', () => {
    const game = createBoardGame(board({ obstacles: [{ x: 4, y: 7 }] }), T0, () => 0.5);
    const out = game.press('up', T0);
    expect(out).toMatchObject({ type: 'hop', blocked: true, to: { x: 4, y: 8 } });
    expect(game.hero).toEqual({ x: 4, y: 8 });
    expect(game.run.streak).toBe(1);
  });

  it('ignores a second press in the same hop window', () => {
    const game = createBoardGame(board(), T0, () => 0.5);
    expect(game.press('up', T0 + 0.01).type).toBe('hop');
    expect(game.press('left', T0 + 0.02)).toEqual({ type: 'ignored' });
  });
});

describe('missions', () => {
  it('stepping on a mark visits it and opens the gate after the last', () => {
    const game = createBoardGame(board(), T0, () => 0.5);
    game.setMission(2);
    for (let i = 0; i < 3; i++) game.press('up', T0 + i);
    const first = game.press('up', T0 + 3);
    expect(first).toMatchObject({ type: 'hop', mark: 0 });
    expect(game.visited[0]).toBe(true);
    expect(game.gateOpen).toBe(false);
    const second = game.press('left', T0 + 4);
    expect(second).toMatchObject({ type: 'hop', mark: 1 });
    expect(game.visited[1]).toBe(true);
    expect(game.gateOpen).toBe(true);
  });

  it('the gate only counts when open', () => {
    const b = board({ gate: { x: 4, y: 7 }, marks: [{ x: 3, y: 7 }, ...board().marks.slice(1)] });
    const game = createBoardGame(b, T0, () => 0.5);
    game.setMission(1);
    expect(game.press('up', T0)).toMatchObject({ type: 'hop', atGate: false });
    expect(game.press('left', T0 + 1)).toMatchObject({ type: 'hop', mark: 0 });
    expect(game.gateOpen).toBe(true);
    expect(game.press('right', T0 + 2)).toMatchObject({ type: 'hop', atGate: true });
  });

  it('patrols are empty without a mission and active with one', () => {
    const b = board({ patrols: [{ path: [{ x: 0, y: 0 }, { x: 0, y: 1 }] }] });
    const game = createBoardGame(b, T0, () => 0.5);
    expect(game.patrols).toEqual([]);
    game.setMission(1);
    expect(game.patrols).toHaveLength(1);
    game.setMission(null);
    expect(game.patrols).toEqual([]);
  });

  it('target points at the next mark, then the gate', () => {
    const game = createBoardGame(board(), T0, () => 0.5);
    expect(game.target()).toBeNull();
    game.setMission(2);
    expect(game.target()).toEqual({ x: 4, y: 4 });
    for (let i = 0; i < 3; i++) game.press('up', T0 + i);
    game.press('up', T0 + 3);
    expect(game.target()).toEqual({ x: 3, y: 4 });
    game.press('left', T0 + 4);
    expect(game.target()).toEqual({ x: 4, y: 0 });
  });
});

describe('advance', () => {
  it('a patrol landing on the hero costs hp and raises alarm', () => {
    const b = board({ patrols: [{ path: [{ x: 4, y: 7 }, { x: 4, y: 8 }] }] });
    const game = createBoardGame(b, T0, () => 0.5);
    game.setMission(1);
    const events = game.advance(T0 + 1);
    expect(events).toHaveLength(1);
    expect(events[0].type).toBe('patrol');
    expect(game.run.hp).toBe(MAX_HP - 1);
    expect(game.run.alarm).toBe(20);
  });

  it('a long gap moves patrols without a pile-up of hits', () => {
    const b = board({ patrols: [{ path: [{ x: 4, y: 7 }, { x: 4, y: 8 }, { x: 4, y: 7 }, { x: 4, y: 8 }] }] });
    const game = createBoardGame(b, T0, () => 0.5);
    game.setMission(1);
    expect(game.advance(T0)).toEqual([]);
    const events = game.advance(T0 + 10.5);
    expect(events.length).toBeLessThanOrEqual(1);
    expect(game.patrols[0]).toEqual({ x: 4, y: 7 });
  });

  it('reaching 0 hp sends the hero to start with full hp', () => {
    const game = createBoardGame(board(), T0, () => 0);
    game.setMission(5);
    game.press('up', T0);
    let out = game.press('up', T0 + 1.3);
    for (let i = 1; i < 5; i++) out = game.press('up', T0 + 1.3 + i);
    expect(out).toMatchObject({ type: 'miss', down: true });
    expect(game.hero).toEqual({ x: 4, y: 8 });
    expect(game.run.hp).toBe(MAX_HP);
    expect(game.run.alarm).toBe(0);
  });
});

describe('nearNpc', () => {
  it('is true next to the npc and false away from it', () => {
    const game = createBoardGame(board({ npc: { x: 5, y: 7 } }), T0, () => 0.5);
    expect(game.nearNpc()).toBe(true);
    game.press('up', T0);
    game.press('up', T0 + 1);
    game.press('up', T0 + 2);
    expect(game.nearNpc()).toBe(false);
  });
});

describe('easy level', () => {
  it('hops on any press, even far from the beat, and never judges', () => {
    const game = createBoardGame(board(), T0, () => 0.5, true);
    const a = game.press('up', T0 + 0.5);
    const b = game.press('up', T0 + 0.5);
    expect(a).toMatchObject({ type: 'hop', blocked: false, to: { x: 4, y: 7 } });
    expect(b).toMatchObject({ type: 'hop', blocked: false, to: { x: 4, y: 6 } });
    expect(game.run.alarm).toBe(0);
    expect(game.run.streak).toBe(0);
    expect(game.run.hp).toBe(MAX_HP);
  });

  it('has no patrols and no patrol hits even when the board defines them', () => {
    const b = board({ patrols: [{ path: [{ x: 4, y: 8 }], step: 1 } as never] });
    const game = createBoardGame(b, T0, () => 0.5, true);
    game.setMission(3);
    expect(game.patrols).toEqual([]);
    expect(game.advance(T0 + 5)).toEqual([]);
  });

  it('still finds marks and opens the gate', () => {
    const game = createBoardGame(board({ marks: [{ x: 4, y: 7 }, { x: 4, y: 6 }, { x: 4, y: 5 }, { x: 1, y: 1 }, { x: 8, y: 8 }] }), T0, () => 0.5, true);
    game.setMission(3);
    game.press('up', T0);
    game.press('up', T0);
    const out = game.press('up', T0);
    expect(out).toMatchObject({ type: 'hop', mark: 2 });
    expect(game.gateOpen).toBe(true);
  });
});
