import type { Hero } from './hero'

/**
 * The hero's progress (level, XP, skills, tokens, gold...) is saved per class in the browser, so it
 * carries over between missions, the village and the board, and survives a reload.
 */
const PREFIX = 'tsdnd.career.'
const CLASSES = ['guardian', 'scout', 'analyst']

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const store = (): Store | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((s) => typeof s === 'string')

/** A saved hero is only trusted when every progress field has the right shape. */
function valid(v: unknown): v is Hero {
  if (!v || typeof v !== 'object') return false
  const h = v as Record<string, unknown>
  const stats = h.stats as Record<string, unknown> | undefined
  return (
    isNum(h.level) &&
    h.level >= 1 &&
    isNum(h.xp) &&
    isNum(h.skillPoints) &&
    isNum(h.tokens) &&
    isNum(h.trust) &&
    isNum(h.greed) &&
    isNum(h.gold) &&
    isStrings(h.skills) &&
    isStrings(h.curses) &&
    !!stats &&
    isNum(stats.focus) &&
    isNum(stats.insight) &&
    isNum(stats.grit)
  )
}

export function saveCareer(hero: Hero, s: Store | null = store()): void {
  try {
    s?.setItem(PREFIX + hero.cls, JSON.stringify(hero))
  } catch {
    // storage full or blocked: the progress just lasts for this session
  }
}

/**
 * The hero to play with: the saved one of the chosen class (with the name and looks from the editor),
 * or, for a class with no save yet, the starter hero in the chosen look.
 */
export function loadCareer(chosen: Hero, starter: Hero, s: Store | null = store()): Hero {
  try {
    const raw = s?.getItem(PREFIX + chosen.cls)
    if (raw) {
      const saved: unknown = JSON.parse(raw)
      if (valid(saved)) return { ...saved, name: chosen.name, cls: chosen.cls, look: chosen.look }
    }
  } catch {
    // a broken save is the same as no save
  }
  return { ...starter, name: chosen.name, cls: chosen.cls, look: chosen.look, stats: chosen.stats }
}

export function hasCareer(s: Store | null = store()): boolean {
  return CLASSES.some((c) => !!s?.getItem(PREFIX + c))
}

export function resetCareers(s: Store | null = store()): void {
  for (const c of CLASSES) s?.removeItem(PREFIX + c)
}
