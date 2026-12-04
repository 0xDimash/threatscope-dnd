import { CATALOG, type Dungeon, type WeakSpot } from './dungeon'
import type { Hero } from './hero'
import { addXp } from './progression'

function findSpot(d: Dungeon, uid: string): WeakSpot {
  const spot = d.spots.find((candidate) => candidate.uid === uid)

  if (!spot || !spot.found) throw new Error('spot not found')
  if (spot.decision !== 'none') throw new Error('already decided')

  return spot
}

function difficultyOf(spot: WeakSpot): number {
  return CATALOG.find((entry) => entry.id === spot.catalogId)?.difficulty ?? 10
}

function lessonOf(spot: WeakSpot): string {
  return CATALOG.find((entry) => entry.id === spot.catalogId)?.lessonKey ?? ''
}

function decide(d: Dungeon, spot: WeakSpot, decision: 'reported' | 'sold'): Dungeon {
  return {
    ...d,
    spots: d.spots.map((candidate) =>
      candidate.uid === spot.uid ? { ...candidate, decision } : candidate,
    ),
  }
}

export function report(
  d: Dungeon,
  h: Hero,
  uid: string,
): { dungeon: Dungeon; hero: Hero; lessonKey: string } {
  const spot = findSpot(d, uid)
  const withXp = addXp(h, Math.round(40 * d.mods.xpMult))
  const hero = { ...withXp, trust: withXp.trust + 10 }

  return { dungeon: decide(d, spot, 'reported'), hero, lessonKey: lessonOf(spot) }
}

export function sell(
  d: Dungeon,
  h: Hero,
  uid: string,
): { dungeon: Dungeon; hero: Hero; gold: number } {
  const spot = findSpot(d, uid)
  const gold = difficultyOf(spot) * 10
  const hero = { ...h, gold: h.gold + gold, greed: h.greed + 10 }

  return { dungeon: decide(d, spot, 'sold'), hero, gold }
}
