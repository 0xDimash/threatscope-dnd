import { describe, expect, it } from 'vitest';
import { CANONICAL, resolveBoss, type DefenseCard } from '../core/boss';
import { buildDungeon, type Dungeon } from '../core/dungeon';
import type { RoomId } from '../core/types';
import {
  algorithmForScore,
  chooseDrill,
  drillSeed,
  pickDrill,
  scoreShield,
  scoreTimeline,
  scoreTriage,
  shieldRound,
  timelineRound,
  triageRound,
} from './drills';

function correctCount(algorithm: DefenseCard[]): number {
  return CANONICAL.reduce(
    (count, card, index) => count + (algorithm[index] === card ? 1 : 0),
    0,
  );
}

function soldDungeon(catalogId: string): Dungeon {
  const d = buildDungeon('test-company', [catalogId]);
  return { ...d, spots: d.spots.map((spot) => ({ ...spot, decision: 'sold' as const })) };
}

describe('pickDrill', () => {
  it('is deterministic for the same seed', () => {
    expect(pickDrill(7)).toBe(pickDrill(7));
    expect(pickDrill(42)).toBe(pickDrill(42));
  });

  it('reaches all four kinds over seeds 0..20', () => {
    const kinds = new Set(Array.from({ length: 21 }, (_, seed) => pickDrill(seed)));
    expect(kinds.size).toBe(4);
  });
});

describe('algorithmForScore', () => {
  it('has four cards and exactly `score` correct positions for 0..4', () => {
    for (let score = 0; score <= 4; score += 1) {
      const algorithm = algorithmForScore(score);
      expect(algorithm).toHaveLength(4);
      expect(correctCount(algorithm)).toBe(score);
      algorithm.forEach((card, index) => {
        if (index < score) expect(card).toBe(CANONICAL[index]);
        else expect(card).not.toBe(CANONICAL[index]);
      });
    }
  });

  it('clamps scores outside 0..4', () => {
    expect(correctCount(algorithmForScore(-3))).toBe(0);
    expect(correctCount(algorithmForScore(99))).toBe(4);
  });

  it('reduces boss damage by score * 0.25 through resolveBoss', () => {
    const d = soldDungeon('weak_password');
    const noDefense = resolveBoss(d, []);
    const fullDefense = resolveBoss(d, algorithmForScore(4));
    expect(fullDefense.hits[0].damage).toBe(0);
    expect(noDefense.hits[0].damage).toBeGreaterThan(0);
    expect(resolveBoss(d, algorithmForScore(2)).hits[0].damage).toBe(
      Math.round(noDefense.hits[0].damage / 2),
    );
  });
});

describe('triageRound', () => {
  it('is deterministic and has four alerts with four different answers', () => {
    const a = triageRound(11);
    const b = triageRound(11);
    expect(a).toEqual(b);
    expect(a.alerts).toHaveLength(4);
    expect(new Set(a.alerts.map((alert) => alert.id)).size).toBe(4);
    expect(new Set(a.alerts.map((alert) => alert.answer)).size).toBe(4);
    for (const alert of a.alerts) expect(alert.key.startsWith('drill.')).toBe(true);
  });

  it('shuffles the alert order by seed', () => {
    const orders = new Set(
      Array.from({ length: 21 }, (_, seed) =>
        triageRound(seed).alerts.map((alert) => alert.id).join(','),
      ),
    );
    expect(orders.size).toBeGreaterThan(1);
  });

  it('scores placed cards by matching answers', () => {
    const round = triageRound(4);
    const allPlaced: Record<string, DefenseCard | undefined> = {};
    for (const alert of round.alerts) allPlaced[alert.id] = alert.answer;
    expect(scoreTriage(round, allPlaced)).toBe(4);

    const nonePlaced: Record<string, DefenseCard | undefined> = {};
    expect(scoreTriage(round, nonePlaced)).toBe(0);

    const onePlaced: Record<string, DefenseCard | undefined> = {
      [round.alerts[0].id]: round.alerts[0].answer,
    };
    expect(scoreTriage(round, onePlaced)).toBe(1);

    const wrong: Record<string, DefenseCard | undefined> = {
      [round.alerts[0].id]: round.alerts[0].answer === 'detect' ? 'block' : 'detect',
    };
    expect(scoreTriage(round, wrong)).toBe(0);
  });
});

describe('timelineRound', () => {
  it('is deterministic, uses e1..e4 and never starts solved', () => {
    const a = timelineRound(9);
    const b = timelineRound(9);
    expect(a).toEqual(b);
    expect(a.events).toHaveLength(4);
    expect(a.solution).toEqual(['e1', 'e2', 'e3', 'e4']);
    expect(a.events.map((event) => event.id).sort()).toEqual(a.solution);
    for (const event of a.events) expect(event.key.startsWith('drill.')).toBe(true);

    for (let seed = 0; seed <= 50; seed += 1) {
      expect(timelineRound(seed).events.map((event) => event.id)).not.toEqual(a.solution);
    }
  });

  it('scores positions that match the solution', () => {
    const round = timelineRound(2);
    expect(scoreTimeline(round, round.solution)).toBe(4);
    expect(scoreTimeline(round, [...round.solution].reverse())).toBe(0);
    const order = [...round.solution];
    [order[0], order[1]] = [order[2], order[3]];
    expect(scoreTimeline(round, order)).toBe(2);
  });
});

describe('shieldRound and scoreShield', () => {
  it('uses the ricochet hit rooms and three shields', () => {
    const d = soldDungeon('phishing');
    const round = shieldRound(d, 6);
    const expected = resolveBoss(d, []).hits.map((hit) => hit.room);
    expect(round.rooms).toEqual(expected);
    expect(round.rooms.length).toBe(3);
    expect(round.shields).toBe(3);
    expect(shieldRound(d, 6)).toEqual(round);
  });

  it('returns no rooms and no shields when the attack has no hits', () => {
    const d = buildDungeon('test-company', ['weak_password']);
    expect(shieldRound(d, 1)).toEqual({ rooms: [], shields: 0 });
  });

  it('scores distinct shielded hit rooms and treats an empty attack as defended', () => {
    const round = { rooms: ['reception', 'server', 'vault'] as RoomId[], shields: 3 };
    expect(scoreShield(round, [])).toBe(0);
    expect(scoreShield(round, ['reception'])).toBe(1);
    expect(scoreShield(round, ['reception', 'reception'])).toBe(1);
    expect(scoreShield(round, ['reception', 'server'])).toBe(3);
    expect(scoreShield(round, ['reception', 'server', 'vault'])).toBe(4);
    expect(scoreShield(round, ['network'])).toBe(0);
    expect(scoreShield({ rooms: [], shields: 0 }, [])).toBe(4);
  });
});

describe('chooseDrill', () => {
  const dg = (spots: number, alert: number): Dungeon => ({
    companyId: 'x',
    spots: Array.from({ length: spots }, (_, i) => ({ uid: `u${i}`, catalogId: 'c', room: 'reception' as const, found: true, decision: 'reported' as const })),
    integrity: 100,
    room: 'reception',
    alert,
    mods: { tokens: 3, xpMult: 1 },
  });

  it('never returns shield when no room would be hit', () => {
    for (let spots = 0; spots < 8; spots++) {
      for (let alert = 0; alert < 8; alert++) {
        const d = dg(spots, alert);
        if (pickDrill(drillSeed(d)) === 'shield') expect(chooseDrill(d)).not.toBe('shield');
      }
    }
  });

  it('is the seeded pick otherwise', () => {
    expect(chooseDrill(dg(4, 1))).toBe(pickDrill(drillSeed(dg(4, 1))));
  });
});
