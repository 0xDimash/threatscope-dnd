import { describe, expect, it } from 'vitest'
import { CANONICAL } from './boss'
import type { DefenseCard } from './boss'
import { buildDungeon, CATALOG } from './dungeon'
import type { Dungeon } from './dungeon'
import { dispatch } from './game'
import type { Action, GameState } from './game'
import { createHero } from './hero'
import { mulberry32 } from './dice'
import { ROOM_ORDER } from './types'
import type { Rng } from './types'

const look = { skin: 0, hair: 0, color: 0 }
const fixed = (roll: number): Rng => () => (roll - 1) / 20
const ROOM_SPOTS = ['weak_password', 'old_software', 'no_backups', 'data_leak']

function start(catalogIds: string[] = ROOM_SPOTS): GameState {
  const hero = createHero('Aru', 'scout', look)

  return dispatch(
    { phase: 'contract', hero, dungeon: null, won: null, lessons: [] },
    { type: 'start', hero, companyId: 'c1', catalogIds },
    fixed(20),
  )
}

function currentRoom(state: GameState): Dungeon {
  if (!state.dungeon) throw new Error('no dungeon')
  return state.dungeon
}

/** Searches until the room is empty, then reports every found spot. */
function clearRoom(state: GameState, rng: Rng): GameState {
  let next = state

  for (let i = 0; i < 20; i += 1) {
    const unfound = currentRoom(next).spots.filter(
      (spot) => spot.room === currentRoom(next).room && !spot.found,
    )
    if (unfound.length === 0) break
    next = dispatch(next, { type: 'search' }, rng)
  }

  const found = currentRoom(next).spots.filter(
    (spot) => spot.room === currentRoom(next).room && spot.found && spot.decision === 'none',
  )
  for (const spot of found) {
    next = dispatch(next, { type: 'report', uid: spot.uid }, rng)
  }

  return next
}

/** Searches until the room is empty, then sells every found spot. */
function sellRoom(state: GameState, rng: Rng): GameState {
  let next = state

  for (let i = 0; i < 20; i += 1) {
    const unfound = currentRoom(next).spots.filter(
      (spot) => spot.room === currentRoom(next).room && !spot.found,
    )
    if (unfound.length === 0) break
    next = dispatch(next, { type: 'search' }, rng)
  }

  const found = currentRoom(next).spots.filter(
    (spot) => spot.room === currentRoom(next).room && spot.found && spot.decision === 'none',
  )
  for (const spot of found) {
    next = dispatch(next, { type: 'sell', uid: spot.uid }, rng)
  }

  return next
}

describe('dispatch', () => {
  it('plays a full honest run to a win', () => {
    const rng = fixed(20)
    let state = start()

    for (const room of ROOM_ORDER) {
      expect(currentRoom(state).room).toBe(room)
      state = clearRoom(state, rng)
      state = dispatch(state, { type: 'next' }, rng)
    }

    expect(state.phase).toBe('boss')
    state = dispatch(state, { type: 'defend', algorithm: CANONICAL }, rng)

    expect(state.phase).toBe('end')
    expect(state.won).toBe(true)
    expect(state.lessons).toHaveLength(4)
  })

  it('loses after selling every spot and playing no cards', () => {
    const rng = fixed(20)
    let state = start()

    for (const room of ROOM_ORDER) {
      expect(currentRoom(state).room).toBe(room)
      state = sellRoom(state, rng)
      state = dispatch(state, { type: 'next' }, rng)
    }

    state = dispatch(state, { type: 'defend', algorithm: [] }, rng)

    expect(state.phase).toBe('end')
    expect(state.won).toBe(false)
    expect(state.dungeon?.integrity).toBe(0)
    expect(state.lessons.length).toBeGreaterThan(0)
  })

  it('keeps the hero level and skills on retry', () => {
    const rng = fixed(20)
    let state = start()

    for (let i = 0; i < ROOM_ORDER.length; i += 1) {
      state = sellRoom(state, rng)
      state = dispatch(state, { type: 'next' }, rng)
    }

    state = dispatch(state, { type: 'defend', algorithm: [] }, rng)
    const level = state.hero.level
    const skills = [...state.hero.skills]

    state = dispatch(state, { type: 'retry' }, rng)

    expect(state.phase).toBe('contract')
    expect(state.hero.level).toBe(level)
    expect(state.hero.skills).toEqual(skills)
    expect(state.dungeon).toBeNull()
    expect(state.won).toBeNull()
    expect(state.lessons).toEqual([])
  })

  it('ignores report outside the dungeon phase', () => {
    const state: GameState = {
      phase: 'title',
      hero: createHero('A', 'scout', look),
      dungeon: buildDungeon('c1', ['weak_password']),
      won: null,
      lessons: [],
    }

    expect(dispatch(state, { type: 'report', uid: state.dungeon?.spots[0].uid ?? '' }, fixed(20))).toBe(state)
  })

  it('ignores report for an unfound or already decided spot', () => {
    const state = start(['weak_password'])
    const uid = currentRoom(state).spots[0].uid

    expect(dispatch(state, { type: 'report', uid }, fixed(20))).toBe(state)

    const found = dispatch(state, { type: 'search' }, fixed(20))
    const reported = dispatch(found, { type: 'report', uid }, fixed(20))

    expect(dispatch(reported, { type: 'report', uid }, fixed(20))).toBe(reported)
    expect(dispatch(reported, { type: 'sell', uid }, fixed(20))).toBe(reported)
  })

  it('moves from network to the boss', () => {
    const state = start(['data_leak'])
    const dungeon = { ...currentRoom(state), room: 'network' as const }

    const result = dispatch({ ...state, dungeon }, { type: 'next' }, fixed(20))

    expect(result.phase).toBe('boss')
  })

  it('refills tokens when moving to the next room', () => {
    const state = start(['weak_password', 'old_software'])
    const spent = { ...state, hero: { ...state.hero, tokens: 0 } }

    const result = dispatch(spent, { type: 'next' }, fixed(20))

    expect(result.hero.tokens).toBe(3)
    expect(currentRoom(result).room).toBe('server')
  })

  it('adds alert in the dungeon phase', () => {
    const state = start(['weak_password'])
    const result = dispatch(state, { type: 'alert', n: 2 }, fixed(20))

    expect(currentRoom(result).alert).toBe(2)
  })

  it('ignores alert and mods outside the dungeon phase', () => {
    const state: GameState = {
      phase: 'title',
      hero: createHero('A', 'scout', look),
      dungeon: buildDungeon('c1', ['weak_password']),
      won: null,
      lessons: [],
    }
    const alert: Action = { type: 'alert', n: 2 }
    const mods: Action = { type: 'mods', mods: { tokens: 5, xpMult: 1.5 }, alert: 1 }

    expect(dispatch(state, alert, fixed(20))).toBe(state)
    expect(dispatch(state, mods, fixed(20))).toBe(state)
  })

  it('sets mods and alert with the mods action', () => {
    const state = start(['weak_password'])
    const result = dispatch(
      state,
      { type: 'mods', mods: { tokens: 4, xpMult: 1.25 }, alert: 1 },
      fixed(20),
    )

    expect(currentRoom(result).mods).toEqual({ tokens: 4, xpMult: 1.25 })
    expect(currentRoom(result).alert).toBe(1)
  })

  it('resets alert and mods on a new run after retry', () => {
    const rng = fixed(20)
    let state = start(['weak_password'])
    state = dispatch(state, { type: 'mods', mods: { tokens: 5, xpMult: 1.5 }, alert: 3 }, rng)
    state = dispatch({ ...state, phase: 'end' }, { type: 'retry' }, rng)
    const fresh = dispatch(
      state,
      { type: 'start', hero: state.hero, companyId: 'c1', catalogIds: ['weak_password'] },
      rng,
    )

    expect(currentRoom(fresh).alert).toBe(0)
    expect(currentRoom(fresh).mods).toEqual({ tokens: 3, xpMult: 1 })
  })

  it('skips rooms the dungeon does not use', () => {
    const state = start(['weak_password', 'data_leak'])
    const result = dispatch(state, { type: 'next' }, fixed(20))

    expect(currentRoom(result).room).toBe('network')
  })

  it('survives 200 random actions with a seeded rng', () => {
    const rng = mulberry32(42)
    const pick = <T,>(list: readonly T[]): T => list[Math.floor(rng() * list.length)]
    const types = ['start', 'search', 'next', 'report', 'sell', 'defend', 'retry'] as const
    let state: GameState = {
      phase: 'title',
      hero: createHero('A', 'guardian', look),
      dungeon: null,
      won: null,
      lessons: [],
    }

    for (let i = 0; i < 200; i += 1) {
      const type = pick(types)
      const uid = state.dungeon ? pick(state.dungeon.spots).uid : 'missing'
      const cards: DefenseCard[] = ['detect', 'block', 'fix', 'recover']
      const algorithm = cards.slice(0, Math.floor(rng() * 5))

      const action: Action =
        type === 'start'
          ? {
              type,
              hero: createHero('A', 'analyst', look),
              companyId: 'c1',
              catalogIds: [pick(CATALOG).id, pick(CATALOG).id, pick(CATALOG).id],
            }
          : type === 'report' || type === 'sell'
            ? { type, uid }
            : type === 'defend'
              ? { type, algorithm }
              : { type }

      state = dispatch(state, action, rng)
      expect(['title', 'hero', 'contract', 'dungeon', 'boss', 'end']).toContain(state.phase)
    }
  })
})
