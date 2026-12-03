import { describe, expect, it } from 'vitest'
import { createHero } from './hero'
import { addXp, rankForLevel, XP_FOR_LEVEL } from './progression'

const look = { skin: 0, hair: 0, color: 0 }
const hero = () => createHero('A', 'scout', look)

describe('createHero', () => {
  it('adds the class bonus to the base stats', () => {
    expect(hero().stats).toEqual({ focus: 2, insight: 4, grit: 2 })
  })

  it('starts with the agreed resources', () => {
    expect(hero()).toMatchObject({
      level: 1,
      xp: 0,
      skillPoints: 0,
      tokens: 3,
      trust: 0,
      greed: 0,
      gold: 0,
    })
  })
})

describe('addXp', () => {
  it('levels up at the threshold and awards a skill point', () => {
    const result = addXp(hero(), 100)

    expect(result.level).toBe(2)
    expect(result.skillPoints).toBe(1)
    expect(result.xp).toBe(100)
  })

  it('caps at level 8 and awards one point per level gained', () => {
    const result = addXp(hero(), 99999)

    expect(result.level).toBe(8)
    expect(result.skillPoints).toBe(7)
    expect(result.xp).toBe(99999)
  })

  it('never lets xp go negative', () => {
    const result = addXp({ ...hero(), xp: 10 }, -50)

    expect(result.xp).toBe(0)
  })

  it('does not mutate the input hero', () => {
    const original = hero()
    const result = addXp(original, 100)

    expect(original.level).toBe(1)
    expect(result).not.toBe(original)
  })
})

describe('rankForLevel', () => {
  it.each([
    [1, 'apprentice'],
    [2, 'apprentice'],
    [3, 'scout'],
    [4, 'scout'],
    [5, 'warden'],
    [8, 'dungeonMaster'],
  ] as const)('maps level %i to %s', (level, rank) => {
    expect(rankForLevel(level)).toBe(rank)
  })
})

describe('XP_FOR_LEVEL', () => {
  it('matches the agreed thresholds', () => {
    expect(XP_FOR_LEVEL).toEqual([0, 0, 100, 250, 450, 700, 1000, 1400, 1900])
  })
})
