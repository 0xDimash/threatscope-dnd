import { describe, expect, it } from 'vitest'
import { resolveBoss } from './boss'
import { buildDungeon } from './dungeon'
import type { Dungeon } from './dungeon'
import { buildFacts } from './lens'
import { ACCOUNT_SPOTS, chainStarts, heirRooms } from './ricochet'

function sold(ids: string[], soldIds: string[]): Dungeon {
  const d = buildDungeon('c1', ids)
  return {
    ...d,
    spots: d.spots.map((s) => ({ ...s, found: true, decision: soldIds.includes(s.catalogId) ? 'sold' : 'none' })),
  }
}

describe('Heir: a weak account passes access to the next system', () => {
  it('only account weaknesses are heirs', () => {
    expect([...ACCOUNT_SPOTS].sort()).toEqual(['no_two_step', 'shared_password', 'too_many_admins', 'weak_password'])
  })

  it('a sold weak password makes the next room an entry point', () => {
    const d = sold(['weak_password'], ['weak_password'])
    expect(heirRooms(d)).toEqual(['server'])
    expect(chainStarts(d)).toEqual(['reception', 'server'])
  })

  it('a sold non-account spot has no heir', () => {
    const d = sold(['old_software'], ['old_software'])
    expect(heirRooms(d)).toEqual([])
    expect(chainStarts(d)).toEqual(['server'])
  })

  it('an account spot that was reported passes nothing on', () => {
    const d = sold(['weak_password'], [])
    d.spots[0].decision = 'reported'
    expect(heirRooms(d)).toEqual([])
    expect(chainStarts(d)).toEqual([])
  })

  it('there is no heir after the last room', () => {
    // no catalog account spot lives in the network, so test the helper with a forced room
    const d = sold(['weak_password'], ['weak_password'])
    d.spots[0].room = 'network'
    expect(heirRooms(d)).toEqual([])
  })

  it('the boss hits harder: the heir room starts its own 30/20/10 chain', () => {
    const d = sold(['weak_password'], ['weak_password'])
    const r = resolveBoss(d, [])
    expect(r.hits).toEqual([
      { room: 'reception', damage: 30 },
      { room: 'server', damage: 50 },
      { room: 'vault', damage: 30 },
      { room: 'network', damage: 10 },
    ])
  })

  it('the Lens shows the heir and the extra arcs', () => {
    const facts = buildFacts(sold(['weak_password'], ['weak_password']))
    expect(facts.heirs).toEqual(['server'])
    expect(facts.arcs).toEqual([
      { from: 'reception', to: 'server' },
      { from: 'server', to: 'vault' },
      { from: 'vault', to: 'network' },
    ])
  })

  it('without account spots the Lens lists no heirs', () => {
    expect(buildFacts(sold(['old_software'], ['old_software'])).heirs).toEqual([])
  })
})
