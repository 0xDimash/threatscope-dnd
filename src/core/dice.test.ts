import { describe, expect, it } from 'vitest'
import { check, mulberry32, rollD20 } from './dice'
import type { Rng } from './types'

const fixed = (roll: number): Rng => () => (roll - 1) / 20

describe('rollD20', () => {
  it('returns only integers 1-20 and reaches every value', () => {
    const rng = mulberry32(1)
    const seen = new Set<number>()

    for (let i = 0; i < 2000; i += 1) {
      const roll = rollD20(rng)
      expect(Number.isInteger(roll)).toBe(true)
      expect(roll).toBeGreaterThanOrEqual(1)
      expect(roll).toBeLessThanOrEqual(20)
      seen.add(roll)
    }

    expect(seen.size).toBe(20)
  })
})

describe('check', () => {
  it('treats a natural 20 as success regardless of difficulty', () => {
    const result = check(fixed(20), 0, 100)

    expect(result).toMatchObject({ roll: 20, crit: 'success', success: true })
  })

  it('treats a natural 1 as failure regardless of difficulty', () => {
    const result = check(fixed(1), 100, 0)

    expect(result).toMatchObject({ roll: 1, crit: 'fail', success: false })
  })

  it('compares the total against difficulty otherwise', () => {
    const result = check(fixed(10), 3, 13)

    expect(result).toEqual({ roll: 10, total: 13, success: true, crit: 'none' })
  })
})
