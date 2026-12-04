import { describe, expect, it } from 'vitest'
import { createSyncGrid } from './sync'

const tap = (g: ReturnType<typeof createSyncGrid>, times: number[]) => times.map((t) => g.try(t)?.judgement)

describe('sync grid', () => {
  it('the first press sets the beat', () => {
    const g = createSyncGrid(0)
    expect(g.try(10.37)?.judgement).toBe('good')
  })

  it('locks onto a steady off-music rhythm and then judges it perfect', () => {
    const g = createSyncGrid(0)
    // a player tapping every 0.9 s, 0.3 s off the music's beat
    const times = Array.from({ length: 14 }, (_, i) => 0.3 + i * 0.9)
    const out = tap(g, times)
    expect(out.slice(-4)).toEqual(['perfect', 'perfect', 'perfect', 'perfect'])
    expect(g.hop).toBeGreaterThan(0.85)
    expect(g.hop).toBeLessThan(0.95)
  })

  it('a stray press is a miss and does not move the grid', () => {
    const g = createSyncGrid(0)
    tap(g, [0, 1, 2, 3])
    const hop = g.hop
    expect(g.try(4.5)?.judgement).toBe('miss')
    expect(g.hop).toBe(hop)
    expect(g.try(6)?.judgement).toBe('perfect')
  })

  it('a long pause starts a new phrase', () => {
    const g = createSyncGrid(0)
    tap(g, [0, 1, 2])
    expect(g.try(20.2)?.judgement).toBe('good')
    expect(g.try(21.2)?.judgement).toBe('perfect')
  })

  it('ignores a double press on one beat', () => {
    const g = createSyncGrid(0)
    g.try(0)
    expect(g.try(0.1)).toBeNull()
  })
})
