import skillData from '../content/skills.json'
import type { Hero } from './hero'

export type SkillSchool = 'seeing' | 'doing' | 'asking' | 'guard'
export type SkillKind = 'spell' | 'rune'

export interface Skill {
  id: string
  kind: SkillKind
  school: SkillSchool
  requires: string[]
  minLevel: number
  tokenCost: number
}

export const SKILLS = skillData as unknown as Record<string, Skill>

const COMBOS: Record<string, string[]> = {
  auto_recon: ['log_reader_ai', 'ai_scout'],
  safe_rebuild: ['patch_master', 'backup_shield'],
  trusted_eye: ['threatscope_lens', 'double_check'],
}

export function canLearn(h: Hero, id: string): boolean {
  const skill = SKILLS[id]

  if (!skill) return false
  if (h.skills.includes(id)) return false
  if (h.skillPoints < 1) return false
  if (h.level < skill.minLevel) return false

  return skill.requires.every((required) => h.skills.includes(required))
}

export function learn(h: Hero, id: string): Hero {
  if (!canLearn(h, id)) throw new Error('cannot learn')

  return {
    ...h,
    skillPoints: h.skillPoints - 1,
    skills: [...h.skills, id],
    look: { ...h.look },
    stats: { ...h.stats },
    curses: [...h.curses],
  }
}

export function activeCombos(h: Hero): string[] {
  return Object.entries(COMBOS)
    .filter(([, required]) => required.every((id) => h.skills.includes(id)))
    .map(([id]) => id)
}
