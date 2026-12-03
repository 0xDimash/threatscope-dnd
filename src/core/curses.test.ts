import { describe, expect, it } from 'vitest'
import { castSpell } from './curses'
import { createHero } from './hero'
import type { Hero } from './hero'
import type { Rng } from './types'

const look = { skin: 0, hair: 0, color: 0 }
const fixed = (roll: number): Rng => () => (roll - 1) / 20

function heroWith(skills: string[], overrides: Partial<Hero> = {}): Hero {
  return { ...createHero('A', 'scout', look), skills, ...overrides }
}

describe('castSpell', () => {
  it('applies Hallucination and costs 5 Trust', () => {
    const result = castSpell(heroWith(['log_reader_ai', 'ai_scout']), 'ai_scout', fixed(3))

    expect(result.cursed).toBe(true)
    expect(result.curse).toBe('hallucination')
    expect(result.hero.trust).toBe(-5)
    expect(result.hero.tokens).toBe(2)
    expect(result.effect).toEqual({ trust: -5, xp: 0 })
  })

  it('does not curse when the cure rune is learned', () => {
    const result = castSpell(
      heroWith(['log_reader_ai', 'ai_scout', 'double_check']),
      'ai_scout',
      fixed(3),
    )

    expect(result.cursed).toBe(false)
    expect(result.curse).toBeNull()
    expect(result.hero.trust).toBe(0)
  })

  it('does not curse on a high roll', () => {
    const result = castSpell(heroWith(['log_reader_ai', 'ai_scout']), 'ai_scout', fixed(15))

    expect(result.cursed).toBe(false)
  })

  it('throws without enough tokens', () => {
    const hero = heroWith(['log_reader_ai', 'ai_scout'], { tokens: 0 })

    expect(() => castSpell(hero, 'ai_scout', fixed(15))).toThrow('cannot cast')
  })

  it('throws when the spell is not learned', () => {
    expect(() => castSpell(heroWith([]), 'ai_scout', fixed(15))).toThrow('cannot cast')
  })

  it('applies Prompt Trick to the Oracle', () => {
    const result = castSpell(heroWith(['ai_oracle']), 'ai_oracle', fixed(2))

    expect(result.curse).toBe('prompt_trick')
    expect(result.hero.trust).toBe(-5)
  })

  it('applies Overtrust as an xp loss and floors at zero', () => {
    const low = castSpell(
      heroWith(['ai_copilot', 'ai_auto_fixer'], { xp: 100 }),
      'ai_auto_fixer',
      fixed(1),
    )
    expect(low.curse).toBe('overtrust')
    expect(low.hero.xp).toBe(80)
    expect(low.effect).toEqual({ trust: 0, xp: -20 })

    const floored = castSpell(
      heroWith(['ai_copilot', 'ai_auto_fixer'], { xp: 5 }),
      'ai_auto_fixer',
      fixed(1),
    )
    expect(floored.hero.xp).toBe(0)
    expect(floored.effect.xp).toBe(-5)
  })

  it('does not mutate the input hero', () => {
    const hero = heroWith(['log_reader_ai', 'ai_scout'])
    const result = castSpell(hero, 'ai_scout', fixed(3))

    expect(hero.trust).toBe(0)
    expect(hero.tokens).toBe(3)
    expect(hero.curses).toEqual([])
    expect(result.hero).not.toBe(hero)
  })
})
