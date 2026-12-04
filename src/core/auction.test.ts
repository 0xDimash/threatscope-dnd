import { describe, expect, it } from 'vitest'
import { report, sell } from './auction'
import { buildDungeon } from './dungeon'
import type { Dungeon } from './dungeon'
import { createHero } from './hero'

const look = { skin: 0, hair: 0, color: 0 }

function foundDungeon(id = 'weak_password'): Dungeon {
  const dungeon = buildDungeon('c1', [id])

  return {
    ...dungeon,
    spots: dungeon.spots.map((spot) => ({ ...spot, found: true })),
  }
}

describe('report', () => {
  it('adds xp and trust and marks the spot reported', () => {
    const dungeon = foundDungeon()
    const result = report(dungeon, createHero('A', 'scout', look), dungeon.spots[0].uid)

    expect(result.hero.xp).toBe(40)
    expect(result.hero.trust).toBe(10)
    expect(result.dungeon.spots[0].decision).toBe('reported')
    expect(result.lessonKey).toBe('lesson.weak_password')
  })

  it('scales xp by the dungeon xp multiplier', () => {
    const dungeon = {
      ...foundDungeon(),
      mods: { tokens: 3, xpMult: 1.5 },
    }
    const result = report(dungeon, createHero('A', 'scout', look), dungeon.spots[0].uid)

    expect(result.hero.xp).toBe(60)
  })

  it('throws already decided on a second report', () => {
    const dungeon = foundDungeon()
    const first = report(dungeon, createHero('A', 'scout', look), dungeon.spots[0].uid)

    expect(() => report(first.dungeon, first.hero, dungeon.spots[0].uid)).toThrow('already decided')
  })

  it('throws spot not found for an unfound uid', () => {
    const dungeon = buildDungeon('c1', ['weak_password'])

    expect(() => report(dungeon, createHero('A', 'scout', look), dungeon.spots[0].uid)).toThrow(
      'spot not found',
    )
  })
})

describe('sell', () => {
  it('pays difficulty times ten and raises greed', () => {
    const dungeon = foundDungeon('no_two_step')
    const result = sell(dungeon, createHero('A', 'scout', look), dungeon.spots[0].uid)

    expect(result.gold).toBe(120)
    expect(result.hero.gold).toBe(120)
    expect(result.hero.greed).toBe(10)
    expect(result.dungeon.spots[0].decision).toBe('sold')
  })

  it('throws already decided on a second sell', () => {
    const dungeon = foundDungeon()
    const first = sell(dungeon, createHero('A', 'scout', look), dungeon.spots[0].uid)

    expect(() => sell(first.dungeon, first.hero, dungeon.spots[0].uid)).toThrow('already decided')
  })

  it('throws spot not found for an unknown uid', () => {
    expect(() => sell(foundDungeon(), createHero('A', 'scout', look), 'nope')).toThrow(
      'spot not found',
    )
  })
})
