import { describe, expect, it } from 'vitest'
import { buildDungeon, CATALOG } from './dungeon'
import { buildOverview, feedEvent, INTEL, stateOf, STAGES, threatLevelOf } from './threats'

describe('threats', () => {
  it('knows every weak spot of the catalog', () => {
    for (const c of CATALOG) expect(INTEL[c.id], c.id).toBeDefined()
  })

  it('uses the real ThreatScope risk bands and levels', () => {
    expect([0, 19, 20, 49, 50, 79, 80, 100].map(stateOf)).toEqual([
      'ok', 'ok', 'elevated', 'elevated', 'critical', 'critical', 'compromised', 'compromised',
    ])
    expect([0, 20, 40, 60, 80].map(threatLevelOf)).toEqual(['low', 'guarded', 'elevated', 'high', 'severe'])
  })

  it('builds rooms, threats and the kill chain from a dungeon', () => {
    const d = buildDungeon('x', ['weak_password', 'phishing', 'no_backups'])
    const ov = buildOverview(d)
    expect(ov.rooms).toHaveLength(4)
    expect(ov.threats).toHaveLength(3)
    expect(ov.chain.initial_access).toBe(1)
    expect(ov.chain.impact).toBe(0.5)
    expect(Object.keys(ov.chain)).toEqual([...STAGES])
    // the worst threat comes first
    expect(ov.threats[0].severity).toBe('critical')
  })

  it('stops counting a threat once it is found', () => {
    const d = buildDungeon('x', ['no_backups'])
    d.spots[0].found = true
    const ov = buildOverview(d)
    expect(ov.threats[0].contained).toBe(true)
    expect(ov.chain.impact).toBe(0)
    expect(ov.peak).toBe(0)
  })

  it('feeds active threats between quiet scans, and never an empty feed', () => {
    const d = buildDungeon('x', ['phishing'])
    const ov = buildOverview(d)
    const kinds = [0, 1, 2, 3].map((i) => feedEvent(ov, i).noise)
    expect(kinds).toEqual([false, false, true, false])
    d.spots[0].found = true
    expect(feedEvent(buildOverview(d), 0).noise).toBe(true)
  })
})
