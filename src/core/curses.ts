import { rollD20 } from './dice'
import type { Hero } from './hero'
import { SKILLS } from './skills'
import type { Rng } from './types'

export const CURSE_OF: Record<string, string> = {
  ai_scout: 'hallucination',
  ai_auto_fixer: 'overtrust',
  ai_oracle: 'prompt_trick',
  ai_copilot: 'data_leak',
  voice_helper: 'deepfake',
}

export const CURE_RUNE: Record<string, string> = {
  hallucination: 'double_check',
  overtrust: 'human_review',
  prompt_trick: 'input_filter',
  data_leak: 'data_rules',
  deepfake: 'call_back_rule',
}

const TRUST_CURSES = new Set(['hallucination', 'prompt_trick', 'deepfake'])

export interface CastResult {
  hero: Hero
  roll: number
  cursed: boolean
  curse: string | null
  effect: { trust: number; xp: number }
}

export function castSpell(h: Hero, spellId: string, rng: Rng): CastResult {
  const skill = SKILLS[spellId]

  if (!skill || !h.skills.includes(spellId) || h.tokens < skill.tokenCost) {
    throw new Error('cannot cast')
  }

  const roll = rollD20(rng)
  const curse = CURSE_OF[spellId] ?? null
  const cursed = curse !== null && roll <= 5 && !h.skills.includes(CURE_RUNE[curse])

  let hero: Hero = {
    ...h,
    tokens: h.tokens - skill.tokenCost,
    look: { ...h.look },
    stats: { ...h.stats },
    skills: [...h.skills],
    curses: [...h.curses],
  }

  let trust = 0
  let xp = 0

  if (cursed && curse) {
    if (TRUST_CURSES.has(curse)) {
      trust = -5
      hero = { ...hero, trust: hero.trust + trust }
    } else {
      const nextXp = Math.max(0, hero.xp - 20)
      xp = nextXp - hero.xp
      hero = { ...hero, xp: nextXp }
    }

    if (!hero.curses.includes(curse)) {
      hero = { ...hero, curses: [...hero.curses, curse] }
    }
  }

  return { hero, roll, cursed, curse: cursed ? curse : null, effect: { trust, xp } }
}
