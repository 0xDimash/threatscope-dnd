import { describe, expect, it } from 'vitest'
import { CANONICAL, resolveBoss } from './boss'
import { buildDungeon } from './dungeon'
import type { Dungeon } from './dungeon'

function withSold(ids: string[], soldIds: string[]): Dungeon {
  const dungeon = buildDungeon('c1', ids)

  return {
    ...dungeon,
    spots: dungeon.spots.map((spot) => ({
      ...spot,
      found: true,
      decision: soldIds.includes(spot.catalogId) ? 'sold' : 'none',
    })),
  }
}

describe('resolveBoss', () => {
  it('fails early with no sold spots', () => {
    const dungeon = withSold(['weak_password'], [])
    const result = resolveBoss(dungeon, [])

    expect(result.hits).toEqual([])
    expect(result.victory).toBe(true)
  })

  it('ricochets from the sold room through the following rooms', () => {
    const dungeon = withSold(['old_software'], ['old_software'])
    const result = resolveBoss(dungeon, [])

    expect(result.hits).toEqual([
      { room: 'server', damage: 30 },
      { room: 'vault', damage: 20 },
      { room: 'network', damage: 10 },
    ])
    expect(result.integrity).toBe(40)
    expect(result.victory).toBe(false)
  })

  it('lowers integrity by five per alert point', () => {
    const dungeon = { ...withSold(['weak_password'], []), alert: 3 }
    const result = resolveBoss(dungeon, [])

    expect(result.integrity).toBe(85)
    expect(result.victory).toBe(true)
  })

  it('four correct cards cancel the attack', () => {
    const dungeon = withSold(['old_software'], ['old_software'])
    const result = resolveBoss(dungeon, CANONICAL)

    expect(result.hits.map((hit) => hit.damage)).toEqual([0, 0, 0])
    expect(result.victory).toBe(true)
  })

  it('one correct card reduces every hit by 25%, rounded', () => {
    const dungeon = withSold(['old_software'], ['old_software'])
    const result = resolveBoss(dungeon, ['detect'])

    expect(result.hits.map((hit) => hit.damage)).toEqual([23, 15, 8])
  })

  it('stops at the last room', () => {
    const dungeon = withSold(['data_leak'], ['data_leak'])
    const result = resolveBoss(dungeon, [])

    expect(result.hits).toEqual([{ room: 'network', damage: 30 }])
  })

  it('survives a player who sold every spot', () => {
    const dungeon = withSold(
      ['weak_password', 'old_software', 'no_backups', 'data_leak'],
      ['weak_password', 'old_software', 'no_backups', 'data_leak'],
    )
    const result = resolveBoss(dungeon, [])

    expect(result.integrity).toBe(0)
    expect(result.victory).toBe(false)
  })
})
