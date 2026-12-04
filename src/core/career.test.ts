import { describe, expect, it } from 'vitest'
import { hasCareer, loadCareer, resetCareers, saveCareer } from './career'
import { createHero } from './hero'

function memory(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const m = new Map<string, string>()
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  }
}

const look = { skin: 0, hair: 0, color: 0 }

describe('career', () => {
  it('gives the starter hero when nothing is saved', () => {
    const s = memory()
    const starter = { ...createHero('Aru', 'scout', look), xp: 70, skillPoints: 1 }
    const h = loadCareer(createHero('Mia', 'scout', look), starter, s)
    expect(h.name).toBe('Mia')
    expect(h.xp).toBe(70)
  })

  it('brings the progress back, with the name and looks from the editor', () => {
    const s = memory()
    const played = { ...createHero('Aru', 'guardian', look), level: 4, xp: 12, gold: 80, skills: ['a', 'b'] }
    saveCareer(played, s)
    const h = loadCareer(createHero('Zed', 'guardian', { skin: 1, hair: 2, color: 3 }), createHero('x', 'guardian', look), s)
    expect(h.level).toBe(4)
    expect(h.gold).toBe(80)
    expect(h.skills).toEqual(['a', 'b'])
    expect(h.name).toBe('Zed')
    expect(h.look).toEqual({ skin: 1, hair: 2, color: 3 })
  })

  it('keeps each class on its own save', () => {
    const s = memory()
    saveCareer({ ...createHero('A', 'guardian', look), level: 5 }, s)
    const scout = loadCareer(createHero('A', 'scout', look), createHero('A', 'scout', look), s)
    expect(scout.level).toBe(1)
  })

  it('ignores a broken save and can reset', () => {
    const s = memory()
    s.setItem('tsdnd.career.scout', '{"level":"x"}')
    expect(loadCareer(createHero('A', 'scout', look), createHero('A', 'scout', look), s).level).toBe(1)
    saveCareer(createHero('A', 'scout', look), s)
    expect(hasCareer(s)).toBe(true)
    resetCareers(s)
    expect(hasCareer(s)).toBe(false)
  })
})
