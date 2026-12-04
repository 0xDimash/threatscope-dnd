import catalogData from '../content/weak-spots.json'
import { check } from './dice'
import type { Hero } from './hero'
import { activeCombos, SKILLS } from './skills'
import type { CheckResult, RoomId, Rng } from './types'

export interface CatalogSpot {
  id: string
  room: RoomId
  difficulty: number
  lessonKey: string
}

export const CATALOG = catalogData as unknown as CatalogSpot[]

export interface WeakSpot {
  uid: string
  catalogId: string
  room: RoomId
  found: boolean
  decision: 'none' | 'reported' | 'sold'
}

export interface Dungeon {
  companyId: string
  spots: WeakSpot[]
  integrity: number
  room: RoomId
  alert: number
  mods: { tokens: number; xpMult: number }
}

const NO_ROLL: CheckResult = { roll: 0, total: 0, success: false, crit: 'none' }

export function buildDungeon(companyId: string, catalogIds: string[]): Dungeon {
  const spots: WeakSpot[] = []

  catalogIds.forEach((catalogId, index) => {
    const template = CATALOG.find((entry) => entry.id === catalogId)
    if (!template) return

    spots.push({
      uid: `${companyId}:${catalogId}:${index}`,
      catalogId,
      room: template.room,
      found: false,
      decision: 'none',
    })
  })

  return {
    companyId,
    spots,
    integrity: 100,
    room: 'reception',
    alert: 0,
    mods: { tokens: 3, xpMult: 1 },
  }
}

function searchBonus(h: Hero): number {
  const seeingSpells = h.skills.filter((id) => {
    const skill = SKILLS[id]
    return skill?.kind === 'spell' && skill.school === 'seeing'
  }).length
  const comboBonus = activeCombos(h).includes('auto_recon') ? 1 : 0

  return Math.max(h.stats.insight, h.stats.focus) + 2 * seeingSpells + comboBonus
}

function difficultyOf(catalogId: string): number {
  return CATALOG.find((entry) => entry.id === catalogId)?.difficulty ?? 10
}

export function searchRoom(
  d: Dungeon,
  h: Hero,
  rng: Rng,
): { dungeon: Dungeon; result: CheckResult; foundUid: string | null } {
  const candidates = d.spots.filter((spot) => spot.room === d.room && !spot.found)

  if (candidates.length === 0) {
    return { dungeon: d, result: NO_ROLL, foundUid: null }
  }

  const difficulty = Math.max(...candidates.map((spot) => difficultyOf(spot.catalogId)))
  const result = check(rng, searchBonus(h), difficulty)

  if (!result.success) {
    return { dungeon: d, result, foundUid: null }
  }

  const target = candidates[0]

  return {
    dungeon: {
      ...d,
      spots: d.spots.map((spot) => (spot.uid === target.uid ? { ...spot, found: true } : spot)),
    },
    result,
    foundUid: target.uid,
  }
}

export function enterRoom(d: Dungeon, h: Hero, room: RoomId): { dungeon: Dungeon; hero: Hero } {
  return {
    dungeon: { ...d, room },
    hero: {
      ...h,
      tokens: d.mods.tokens,
      look: { ...h.look },
      stats: { ...h.stats },
      skills: [...h.skills],
      curses: [...h.curses],
    },
  }
}
