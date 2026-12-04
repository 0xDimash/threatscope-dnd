import type { Dungeon } from './dungeon'
import { chainStarts } from './ricochet'
import { ROOM_ORDER } from './types'
import type { RoomId } from './types'

export type DefenseCard = 'detect' | 'block' | 'fix' | 'recover'

export const CANONICAL: DefenseCard[] = ['detect', 'block', 'fix', 'recover']

const BASE_DAMAGE = [30, 20, 10]

export interface Hit {
  room: RoomId
  damage: number
}

export interface BossResult {
  hits: Hit[]
  integrity: number
  victory: boolean
}

export function resolveBoss(d: Dungeon, algorithm: DefenseCard[]): BossResult {
  const correct = CANONICAL.reduce(
    (count, card, index) => count + (algorithm[index] === card ? 1 : 0),
    0,
  )
  const reduction = Math.min(1, correct * 0.25)

  // Every compromised room gives the Bad Hacker an entry point; the chain
  // ricochets forward with 30/20/10 base damage.
  // A sold weak account also starts a chain in the next room (Heir, see ricochet.ts).
  const soldRooms = chainStarts(d)
  const damageByRoom = new Map<RoomId, number>()

  for (const startRoom of soldRooms) {
    const start = ROOM_ORDER.indexOf(startRoom)

    for (let hop = 0; hop < BASE_DAMAGE.length; hop += 1) {
      const room = ROOM_ORDER[start + hop]
      if (!room) break

      const damage = Math.max(0, Math.round(BASE_DAMAGE[hop] * (1 - reduction)))
      damageByRoom.set(room, (damageByRoom.get(room) ?? 0) + damage)
    }
  }

  const hits = ROOM_ORDER.filter((room) => damageByRoom.has(room)).map((room) => ({
    room,
    damage: damageByRoom.get(room) ?? 0,
  }))
  const integrity = Math.max(
    0,
    d.integrity - 5 * d.alert - hits.reduce((sum, hit) => sum + hit.damage, 0),
  )

  return { hits, integrity, victory: integrity >= 50 }
}
