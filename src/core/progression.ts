import type { Hero } from './hero'

export const XP_FOR_LEVEL = [0, 0, 100, 250, 450, 700, 1000, 1400, 1900] as const

export type Rank = 'apprentice' | 'scout' | 'warden' | 'dungeonMaster'

export function addXp(h: Hero, amount: number): Hero {
  const xp = Math.max(0, h.xp + amount)
  let level = h.level
  let skillPoints = h.skillPoints

  while (level < 8 && xp >= XP_FOR_LEVEL[level + 1]) {
    level += 1
    skillPoints += 1
  }

  return {
    ...h,
    xp,
    level,
    skillPoints,
    look: { ...h.look },
    stats: { ...h.stats },
    skills: [...h.skills],
    curses: [...h.curses],
  }
}

export function rankForLevel(level: number): Rank {
  if (level >= 8) return 'dungeonMaster'
  if (level >= 5) return 'warden'
  if (level >= 3) return 'scout'
  return 'apprentice'
}
