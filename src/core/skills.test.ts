import { describe, expect, it } from 'vitest'
import { createHero } from './hero'
import type { Hero } from './hero'
import { activeCombos, canLearn, learn, SKILLS } from './skills'

const look = { skin: 0, hair: 0, color: 0 }
const base = (): Hero => createHero('A', 'analyst', look)

describe('canLearn', () => {
  it('needs a skill point', () => {
    expect(canLearn(base(), 'log_reader_ai')).toBe(false)
  })

  it('needs the prerequisite skill', () => {
    const hero = { ...base(), skillPoints: 1 }

    expect(canLearn(hero, 'ai_scout')).toBe(false)
  })

  it('enforces the minimum level', () => {
    const hero = { ...base(), skillPoints: 1, skills: ['log_reader_ai', 'ai_scout'] }

    expect(canLearn(hero, 'threatscope_lens')).toBe(false)
    expect(canLearn({ ...hero, level: 2 }, 'threatscope_lens')).toBe(true)
  })

  it('rejects unknown skills and skills already learned', () => {
    const hero = { ...base(), skillPoints: 1, skills: ['log_reader_ai'] }

    expect(canLearn(hero, 'nope')).toBe(false)
    expect(canLearn(hero, 'log_reader_ai')).toBe(false)
  })
})

describe('learn', () => {
  it('spends one point and adds the skill', () => {
    const hero = { ...base(), skillPoints: 1 }
    const result = learn(hero, 'log_reader_ai')

    expect(result.skillPoints).toBe(0)
    expect(result.skills).toContain('log_reader_ai')
    expect(hero.skills).toEqual([])
  })

  it('throws when the skill is already learned', () => {
    const hero = { ...base(), skillPoints: 2, skills: ['log_reader_ai'] }

    expect(() => learn(hero, 'log_reader_ai')).toThrow('cannot learn')
  })
})

describe('activeCombos', () => {
  it('detects Safe Rebuild', () => {
    const hero = { ...base(), skills: ['patch_master', 'backup_shield'] }

    expect(activeCombos(hero)).toEqual(['safe_rebuild'])
  })

  it('detects Auto-Recon and Trusted Eye together', () => {
    const hero = {
      ...base(),
      skills: ['log_reader_ai', 'ai_scout', 'threatscope_lens', 'double_check'],
    }

    expect(activeCombos(hero)).toEqual(['auto_recon', 'trusted_eye'])
  })
})

describe('SKILLS', () => {
  it('costs one token per spell and nothing per rune', () => {
    for (const skill of Object.values(SKILLS)) {
      expect(skill.tokenCost).toBe(skill.kind === 'spell' ? 1 : 0)
    }
  })

  it('contains all five cure runes', () => {
    const cures = ['double_check', 'human_review', 'input_filter', 'data_rules', 'call_back_rule']

    for (const cure of cures) {
      expect(SKILLS[cure]).toBeDefined()
    }
  })
})
