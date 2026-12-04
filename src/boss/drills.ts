import type { DefenseCard } from '../core/boss';
import { CANONICAL, resolveBoss } from '../core/boss';
import type { Dungeon } from '../core/dungeon';
import type { RoomId } from '../core/types';

export type DrillKind = 'order' | 'triage' | 'timeline' | 'shield';

export interface TriageAlert {
  id: string;
  key: string;
  answer: DefenseCard;
}

export interface TriageRound {
  alerts: TriageAlert[];
}

export interface TimelineEvent {
  id: string;
  key: string;
}

export interface TimelineRound {
  events: TimelineEvent[];
  solution: string[];
}

export interface ShieldRound {
  rooms: RoomId[];
  shields: number;
}

const DRILLS: DrillKind[] = ['order', 'triage', 'timeline', 'shield'];

const TRIAGE_TEXTS: Record<DefenseCard, string[]> = {
  detect: [
    'Odd logins at 3 a.m.',
    'A strange device joined the office network.',
    'The alarm log shows an unusual pattern.',
  ],
  block: [
    'A bad file is spreading.',
    'A harmful message is being sent to staff.',
    'A blocked service keeps trying again.',
  ],
  fix: [
    'A door has a weak lock.',
    'An old program needs an update.',
    'A password is too easy to guess.',
  ],
  recover: [
    'Systems are down, restore from backup.',
    'Data is lost, bring it back.',
    'The office is offline, restart the service.',
  ],
};

const TIMELINE_TEXTS: string[][] = [
  [
    'A fake email is sent',
    'A worker clicks the link',
    'The attacker gets in',
    'The company notices the alarm',
  ],
  [
    'A weak password is guessed',
    'The attacker logs in',
    'A strange file appears',
    'The team locks the account',
  ],
  [
    'An old program has a known flaw',
    'The attacker uses the flaw',
    'Data is copied',
    'The team restores a backup',
  ],
];

/** Small deterministic PRNG. Same seed gives the same shuffle everywhere. */
function seeded(seed: number): () => number {
  let state = Math.floor(Math.abs(seed)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], seed: number): T[] {
  const rand = seeded(seed);
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function pickDrill(seed: number): DrillKind {
  const safe = Number.isFinite(seed) ? Math.floor(Math.abs(seed)) : 0;
  return DRILLS[safe % DRILLS.length];
}

/** The seed the boss screen derives from the dungeon (it has no seed of its own). */
export function drillSeed(d: Dungeon): number {
  return d.spots.length + d.alert + d.integrity;
}

/** The drill for this dungeon: the seeded pick, but never Shield when nothing will hit a room. */
export function chooseDrill(d: Dungeon): DrillKind {
  const seed = drillSeed(d);
  const kind = pickDrill(seed);
  if (kind === 'shield' && shieldRound(d, seed).rooms.length === 0) return 'order';
  return kind;
}

export function algorithmForScore(score: number): DefenseCard[] {
  const safe = Number.isFinite(score) ? Math.floor(score) : 0;
  const correct = Math.max(0, Math.min(CANONICAL.length, safe));

  return CANONICAL.map((card, index) =>
    index < correct ? card : CANONICAL[(index + 1) % CANONICAL.length],
  );
}

export function triageRound(seed: number): TriageRound {
  const rand = seeded(seed);
  const answers: DefenseCard[] = ['detect', 'block', 'fix', 'recover'];
  const alerts = answers.map((answer, index) => {
    const variant = Math.floor(rand() * TRIAGE_TEXTS[answer].length);
    return {
      id: `a${index + 1}`,
      key: `drill.triage.${answer}.${variant + 1}`,
      answer,
    };
  });

  return { alerts: shuffle(alerts, seed) };
}

export function scoreTriage(
  round: TriageRound,
  placed: Record<string, DefenseCard | undefined>,
): number {
  return round.alerts.reduce(
    (correct, alert) => correct + (placed[alert.id] === alert.answer ? 1 : 0),
    0,
  );
}

export function timelineRound(seed: number): TimelineRound {
  const variant = Math.abs(Math.floor(seed)) % TIMELINE_TEXTS.length;
  const texts = TIMELINE_TEXTS[variant];
  const solved = texts.map((_, index) => ({ id: `e${index + 1}`, key: `drill.timeline.${variant + 1}.${index + 1}` }));
  let events = shuffle(solved, seed + 1);

  // A round that is already solved has nothing to drag.
  if (events.every((event, index) => event.id === solved[index].id)) {
    events = [...events.slice(1), events[0]];
  }

  return { events, solution: solved.map((event) => event.id) };
}

export function scoreTimeline(round: TimelineRound, order: string[]): number {
  return round.solution.reduce(
    (correct, id, index) => correct + (order[index] === id ? 1 : 0),
    0,
  );
}

export function shieldRound(dungeon: Dungeon, _seed: number): ShieldRound {
  const rooms = resolveBoss(dungeon, []).hits.map((hit) => hit.room);
  if (rooms.length === 0) return { rooms: [], shields: 0 };

  return { rooms, shields: 3 };
}

export function scoreShield(round: ShieldRound, shielded: RoomId[]): number {
  if (round.rooms.length === 0) return 4;

  const distinct = new Set(shielded.filter((room) => round.rooms.includes(room)));
  return Math.min(4, Math.round((4 * distinct.size) / round.rooms.length));
}
