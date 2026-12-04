import { createHopGate, hopIndexAt } from './beat';
import type { SyncGrid } from './sync';
import { MAX_MARKS, move, near, patrolCell, same, type Board, type Cell, type Dir } from './board';
import {
  applyJudgement,
  applySave,
  isDown,
  newRun,
  patrolHit,
  revive,
  trapSave,
  type Run,
  type Save,
} from './rules';

export type BoardEvent = { type: 'patrol'; run: Run } | { type: 'down'; run: Run };

export type Outcome =
  | { type: 'ignored' }
  | {
      type: 'hop';
      judgement: 'perfect' | 'good';
      from: Cell;
      to: Cell;
      blocked: boolean;
      mark: number | null;
      atGate: boolean;
      run: Run;
    }
  | { type: 'miss'; save: Save | null; down: boolean; run: Run };

export interface BoardGame {
  readonly board: Board;
  readonly hero: Cell;
  readonly run: Run;
  readonly visited: boolean[];
  readonly marks: number;
  readonly gateOpen: boolean;
  readonly patrols: Cell[];
  setMission(marks: number | null): void;
  press(dir: Dir, t: number): Outcome;
  advance(now: number): BoardEvent[];
  nearNpc(): boolean;
  target(): Cell | null;
}

/**
 * `easy` drops the rhythm: every press hops at once with no judging, there are no patrols, and nothing
 * raises the alarm or costs hit points. With `sync`, presses are judged against the player's own rhythm.
 */
export function createBoardGame(board: Board, t0: number, rng: () => number, easy = false, sync?: SyncGrid): BoardGame {
  const gate = createHopGate();
  let hero: Cell = { ...board.start };
  let run = newRun();
  const visited = new Array<boolean>(MAX_MARKS).fill(false);
  let marks = 0;
  let lastHop = 0;
  let patrols: Cell[] = [];

  const gateOpen = (): boolean => marks > 0 && visited.slice(0, marks).every(Boolean);

  /** A downed hero goes back to the start with full hp and a clean alarm. */
  const settle = (): boolean => {
    if (!isDown(run)) return false;
    run = revive(run);
    hero = { ...board.start };
    return true;
  };

  return {
    board,
    get hero() {
      return hero;
    },
    get run() {
      return run;
    },
    visited,
    get marks() {
      return marks;
    },
    get gateOpen() {
      return gateOpen();
    },
    get patrols() {
      return patrols;
    },

    setMission(n) {
      marks = Math.max(0, Math.min(MAX_MARKS, n ?? 0));
      visited.fill(false);
      patrols = marks > 0 && !easy ? board.patrols.map((p) => patrolCell(p, lastHop)) : [];
    },

    press(dir, t) {
      const hit = easy ? { judgement: 'good' as const } : sync ? sync.try(t) : gate.try(t, t0);
      if (hit === null) return { type: 'ignored' };

      if (hit.judgement === 'miss') {
        // The village is safe: a miss costs nothing and rolls no save.
        if (marks === 0) return { type: 'miss', save: null, down: false, run };
        run = applyJudgement(run, 'miss');
        const save = trapSave(rng, run.alarm);
        run = applySave(run, save);
        return { type: 'miss', save, down: settle(), run };
      }

      const from = hero;
      const to = move(board, from, dir);
      hero = to;
      if (!easy) run = applyJudgement(run, hit.judgement);

      let mark: number | null = null;
      for (let i = 0; i < marks; i++) {
        if (!visited[i] && same(board.marks[i], to)) {
          visited[i] = true;
          mark = i;
          break;
        }
      }

      return {
        type: 'hop',
        judgement: hit.judgement,
        from,
        to,
        blocked: same(from, to),
        mark,
        atGate: gateOpen() && same(to, board.gate),
        run,
      };
    },

    advance(now) {
      const events: BoardEvent[] = [];
      if (easy) return events;
      const hop = hopIndexAt(now, t0);
      if (hop <= lastHop) return events;

      const gap = hop - lastHop;
      lastHop = hop;
      if (marks === 0) return events;

      // A tab return or a long frame gap must not replay every missed patrol step.
      if (gap > 2) {
        patrols = board.patrols.map((p) => patrolCell(p, hop));
        return events;
      }

      let hit = false;
      for (let i = hop - gap + 1; i <= hop; i++) {
        patrols = board.patrols.map((p) => patrolCell(p, i));
        if (patrols.some((c) => same(c, hero))) hit = true;
      }
      if (!hit) return events;

      run = patrolHit(run);
      events.push({ type: 'patrol', run });
      if (settle()) events.push({ type: 'down', run });
      return events;
    },

    nearNpc() {
      return near(hero, board.npc);
    },

    target() {
      for (let i = 0; i < marks; i++) if (!visited[i]) return board.marks[i];
      return gateOpen() ? board.gate : null;
    },
  };
}
