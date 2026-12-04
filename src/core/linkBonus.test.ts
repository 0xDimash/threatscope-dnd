import { describe, expect, it } from 'vitest'
import { createHero } from './hero'
import { applyBonus, BONUS, claimLink, isClaimed, takePending } from './linkBonus'

const mem = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}

describe('link bonus', () => {
  it('pays once per link', () => {
    const s = mem()
    expect(claimLink('site', s)).toBe(true)
    expect(claimLink('site', s)).toBe(false)
    expect(isClaimed('site', s)).toBe(true)
    expect(claimLink('core', s)).toBe(true)
    expect(takePending(s)).toBe(2)
    expect(takePending(s)).toBe(0)
  })

  it('adds tokens and gold for every bonus', () => {
    const h = createHero('A', 'scout', { skin: 0, hair: 0, color: 0 })
    const b = applyBonus(h, 2)
    expect(b.tokens).toBe(h.tokens + BONUS.tokens * 2)
    expect(b.gold).toBe(h.gold + BONUS.gold * 2)
  })

  it('does nothing without storage', () => {
    expect(claimLink('x', null)).toBe(false)
    expect(takePending(null)).toBe(0)
  })
})
