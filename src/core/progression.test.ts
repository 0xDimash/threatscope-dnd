import { describe, expect, it } from 'vitest'
import { createHero } from './hero'
import { addXp, rankForLevel } from './progression'

const look = { skin: 0, hair: 0, color: 0 }
const hero = () => createHero('A', 'scout', look)

describe('progression', () => {
  it('awards a point for each level crossed by a single xp grant', () => {
    const result = addXp(hero(), 700)

    expect(result.level).toBe(5)
    expect(result.skillPoints).toBe(4)
  })

  it('stops awarding points at the level cap', () => {
    const atCap = { ...hero(), level: 8, skillPoints: 3, xp: 1900 }
    const result = addXp(atCap, 500)

    expect(result.level).toBe(8)
    expect(result.skillPoints).toBe(3)
    expect(result.xp).toBe(2400)
  })

  it('keeps the rank boundaries stable', () => {
    expect(rankForLevel(0)).toBe('apprentice')
    expect(rankForLevel(2)).toBe('apprentice')
    expect(rankForLevel(3)).toBe('scout')
    expect(rankForLevel(4)).toBe('scout')
    expect(rankForLevel(5)).toBe('warden')
    expect(rankForLevel(7)).toBe('warden')
    expect(rankForLevel(8)).toBe('dungeonMaster')
  })
})
