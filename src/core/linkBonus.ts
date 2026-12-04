import type { Hero } from './hero'

/** A small thank-you for opening one of our links: once per link, per browser. */
export const BONUS = { tokens: 1, gold: 25 } as const

const KEY = 'tsdnd.links'
const PENDING = 'tsdnd.linkPending'

type Store = Pick<Storage, 'getItem' | 'setItem'>

const store = (): Store | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

function read(s: Store | null): string[] {
  try {
    const v = JSON.parse(s?.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

export const isClaimed = (id: string, s: Store | null = store()): boolean => read(s).includes(id)

/** True the first time this link is claimed; the reward is then waiting in `takePending`. */
export function claimLink(id: string, s: Store | null = store()): boolean {
  if (!s || isClaimed(id, s)) return false
  try {
    s.setItem(KEY, JSON.stringify([...read(s), id]))
    s.setItem(PENDING, String(pending(s) + 1))
  } catch {
    return false
  }
  return true
}

function pending(s: Store | null): number {
  const n = Number(s?.getItem(PENDING) ?? 0)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
}

/** How many unpaid bonuses are waiting, and clear them. */
export function takePending(s: Store | null = store()): number {
  const n = pending(s)
  if (n > 0) {
    try {
      s?.setItem(PENDING, '0')
    } catch {
      // paid twice at worst
    }
  }
  return n
}

export const applyBonus = (h: Hero, n: number): Hero => ({
  ...h,
  tokens: h.tokens + BONUS.tokens * n,
  gold: h.gold + BONUS.gold * n,
})
