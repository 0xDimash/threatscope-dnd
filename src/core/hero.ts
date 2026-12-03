import type { HeroClass, Stat } from './types'

export interface HeroLook {
  skin: number
  hair: number
  color: number
}

export interface Hero {
  name: string
  cls: HeroClass
  look: HeroLook
  stats: Record<Stat, number>
  level: number
  xp: number
  skillPoints: number
  skills: string[]
  curses: string[]
  tokens: number
  trust: number
  greed: number
  gold: number
}

const CLASS_BONUS: Record<HeroClass, Stat> = {
  guardian: 'grit',
  scout: 'insight',
  analyst: 'focus',
}

export function createHero(name: string, cls: HeroClass, look: HeroLook): Hero {
  const stats: Record<Stat, number> = { focus: 2, insight: 2, grit: 2 }
  stats[CLASS_BONUS[cls]] += 2

  return {
    name,
    cls,
    look: { ...look },
    stats,
    level: 1,
    xp: 0,
    skillPoints: 0,
    skills: [],
    curses: [],
    tokens: 3,
    trust: 0,
    greed: 0,
    gold: 0,
  }
}
