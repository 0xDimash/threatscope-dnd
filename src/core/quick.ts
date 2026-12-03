import { buildDungeon } from './dungeon'
import type { GameState } from './game'
import { createHero } from './hero'
import type { Hero, HeroLook } from './hero'
import type { Lang } from './types'

const ARU_LOOK: HeroLook = { skin: 0xf2c9a0, hair: 0x2b1b12, color: 0x2ec4b6 }

// Weak passwords, old software and a leak: three rooms, three lessons.
const QUICK_SPOTS = ['weak_password', 'old_software', 'data_leak']

const QUICK_COMPANY = 'quick-mission'

/**
 * A ready-to-play mission with no contract screen and no network calls.
 * Level 1 with 70 XP means the first report levels Aru up immediately.
 */
export function quickMission(lang: Lang): GameState {
  // The mission is language-neutral for now; Task 16 supplies localized contracts.
  void lang

  const hero: Hero = {
    ...createHero('Aru', 'scout', ARU_LOOK),
    xp: 70,
    skillPoints: 1,
    skills: ['log_reader_ai', 'ai_scout'],
  }

  return {
    phase: 'dungeon',
    hero,
    dungeon: buildDungeon(QUICK_COMPANY, QUICK_SPOTS),
    won: null,
    lessons: [],
  }
}
