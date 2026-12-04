import type { Dungeon } from './dungeon'
import { ROOM_ORDER } from './types'
import type { RoomId } from './types'

/** Weaknesses of accounts: whoever holds one can log in as someone, so the access can be inherited. */
export const ACCOUNT_SPOTS = new Set(['weak_password', 'shared_password', 'no_two_step', 'too_many_admins'])

/**
 * Heir (Наследник / Мұрагер): when a weak account is sold, the stolen access is inherited
 * by the next system. That room becomes an entry point of its own.
 */
export function heirRooms(d: Dungeon): RoomId[] {
  const heirs = new Set<RoomId>()

  for (const spot of d.spots) {
    if (spot.decision !== 'sold' || !ACCOUNT_SPOTS.has(spot.catalogId)) continue
    const next = ROOM_ORDER[ROOM_ORDER.indexOf(spot.room) + 1]
    if (next) heirs.add(next)
  }

  return ROOM_ORDER.filter((room) => heirs.has(room))
}

/** Rooms where a ricochet chain starts: sold rooms plus heir rooms, in castle order. */
export function chainStarts(d: Dungeon): RoomId[] {
  const sold = new Set(d.spots.filter((s) => s.decision === 'sold').map((s) => s.room))
  const heirs = new Set(heirRooms(d))

  return ROOM_ORDER.filter((room) => sold.has(room) || heirs.has(room))
}
