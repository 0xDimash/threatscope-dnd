import { describe, expect, it } from 'vitest'
import { buildDungeon, CATALOG, enterRoom, searchRoom } from './dungeon'
import { createHero } from './hero'
import type { Rng } from './types'

const look = { skin: 0, hair: 0, color: 0 }
const fixed = (roll: number): Rng => () => (roll - 1) / 20

describe('CATALOG', () => {
  it('has at least 12 entries covering every room', () => {
    expect(CATALOG.length).toBeGreaterThanOrEqual(12)
    expect(new Set(CATALOG.map((spot) => spot.room))).toEqual(
      new Set(['reception', 'server', 'vault', 'network']),
    )
  })
})

describe('buildDungeon', () => {
  it('starts with no alert and default mods', () => {
    const dungeon = buildDungeon('c1', ['weak_password'])

    expect(dungeon.alert).toBe(0)
    expect(dungeon.mods).toEqual({ tokens: 3, xpMult: 1 })
  })

  it('ignores unknown catalog ids', () => {
    const dungeon = buildDungeon('c1', ['weak_password', 'nope'])

    expect(dungeon.spots).toHaveLength(1)
    expect(dungeon.spots[0]).toMatchObject({
      catalogId: 'weak_password',
      found: false,
      decision: 'none',
    })
    expect(dungeon.integrity).toBe(100)
    expect(dungeon.room).toBe('reception')
  })
})

describe('searchRoom', () => {
  it('marks the first unfound spot in the room on a natural 20', () => {
    const dungeon = buildDungeon('c1', ['weak_password', 'no_two_step'])
    const before = structuredClone(dungeon)
    const result = searchRoom(dungeon, createHero('A', 'scout', look), fixed(20))

    expect(result.foundUid).toBe(dungeon.spots[0].uid)
    expect(result.dungeon.spots[0].found).toBe(true)
    expect(result.dungeon.spots[1].found).toBe(false)
    expect(before.spots[0].found).toBe(false)
  })

  it('finds nothing on a natural 1', () => {
    const dungeon = buildDungeon('c1', ['weak_password'])
    const result = searchRoom(dungeon, createHero('A', 'scout', look), fixed(1))

    expect(result.foundUid).toBeNull()
    expect(result.dungeon.spots[0].found).toBe(false)
  })

  it('returns without rolling when the room has no unfound spots', () => {
    const dungeon = buildDungeon('c1', ['weak_password'])
    const cleared = {
      ...dungeon,
      spots: dungeon.spots.map((spot) => ({ ...spot, found: true })),
    }
    const result = searchRoom(cleared, createHero('A', 'scout', look), fixed(20))

    expect(result.foundUid).toBeNull()
    expect(result.result.roll).toBe(0)
  })

  it('works for a hero with no skills or points', () => {
    const dungeon = buildDungeon('c1', ['weak_password'])
    const hero = createHero('A', 'guardian', look)

    expect(() => searchRoom(dungeon, hero, fixed(10))).not.toThrow()
  })

  it('uses the highest difficulty in the room', () => {
    const dungeon = buildDungeon('c1', ['weak_password', 'no_two_step'])
    const result = searchRoom(dungeon, createHero('A', 'guardian', look), fixed(10))

    // d20 10 + max(focus 2, insight 2) = 12, exactly enough for no_two_step (12).
    expect(result.result.total).toBe(12)
    expect(result.result.success).toBe(true)
  })
})

describe('enterRoom', () => {
  it('sets the room and refills tokens to 3', () => {
    const dungeon = buildDungeon('c1', ['weak_password'])
    const hero = { ...createHero('A', 'scout', look), tokens: 0 }
    const result = enterRoom(dungeon, hero, 'server')

    expect(result.dungeon.room).toBe('server')
    expect(result.hero.tokens).toBe(3)
    expect(hero.tokens).toBe(0)
  })

  it('gives tokens from mods', () => {
    const dungeon = {
      ...buildDungeon('c1', ['weak_password']),
      mods: { tokens: 5, xpMult: 1 },
    }
    const hero = { ...createHero('A', 'scout', look), tokens: 0 }
    const result = enterRoom(dungeon, hero, 'server')

    expect(result.hero.tokens).toBe(5)
  })
})
