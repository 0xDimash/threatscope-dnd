import { report, sell } from './auction'
import type { DefenseCard } from './boss'
import { resolveBoss } from './boss'
import { CATALOG, buildDungeon, enterRoom, searchRoom } from './dungeon'
import type { Dungeon } from './dungeon'
import type { Hero } from './hero'
import { ROOM_ORDER } from './types'
import type { Rng, RoomId } from './types'

export type Phase = 'title' | 'hero' | 'contract' | 'dungeon' | 'boss' | 'end'

export interface GameState {
  phase: Phase
  hero: Hero
  dungeon: Dungeon | null
  won: boolean | null
  lessons: string[]
}

export type Action =
  | { type: 'start'; hero: Hero; companyId: string; catalogIds: string[] }
  | { type: 'search' }
  | { type: 'next' }
  | { type: 'report'; uid: string }
  | { type: 'sell'; uid: string }
  | { type: 'defend'; algorithm: DefenseCard[] }
  | { type: 'alert'; n: number }
  | { type: 'mods'; mods: { tokens: number; xpMult: number }; alert: number }
  | { type: 'retry' }

const START_PHASES = new Set<Phase>(['title', 'hero', 'contract'])

function lessonFor(catalogId: string): string | null {
  return CATALOG.find((entry) => entry.id === catalogId)?.lessonKey ?? null
}

function nextRoom(dungeon: Dungeon): RoomId | null {
  const start = ROOM_ORDER.indexOf(dungeon.room)

  // Skip rooms this dungeon does not use, so a three-room mission never
  // stops in an empty vault.
  for (let i = start + 1; i < ROOM_ORDER.length; i += 1) {
    const room = ROOM_ORDER[i]
    if (dungeon.spots.some((spot) => spot.room === room)) return room
  }

  return null
}

export function dispatch(state: GameState, action: Action, rng: Rng): GameState {
  switch (action.type) {
    case 'start': {
      if (!START_PHASES.has(state.phase)) return state

      return {
        ...state,
        phase: 'dungeon',
        hero: action.hero,
        dungeon: buildDungeon(action.companyId, action.catalogIds),
        won: null,
        lessons: [],
      }
    }

    case 'search': {
      if (state.phase !== 'dungeon' || !state.dungeon) return state

      return { ...state, dungeon: searchRoom(state.dungeon, state.hero, rng).dungeon }
    }

    case 'next': {
      if (state.phase !== 'dungeon' || !state.dungeon) return state

      const room = nextRoom(state.dungeon)
      if (!room) return { ...state, phase: 'boss' }

      const entered = enterRoom(state.dungeon, state.hero, room)

      return { ...state, dungeon: entered.dungeon, hero: entered.hero }
    }

    case 'report': {
      if (state.phase !== 'dungeon' || !state.dungeon) return state

      const spot = state.dungeon.spots.find((candidate) => candidate.uid === action.uid)
      if (!spot || !spot.found || spot.decision !== 'none') return state

      const result = report(state.dungeon, state.hero, action.uid)
      const lessons = state.lessons.includes(result.lessonKey)
        ? state.lessons
        : [...state.lessons, result.lessonKey]

      return { ...state, dungeon: result.dungeon, hero: result.hero, lessons }
    }

    case 'sell': {
      if (state.phase !== 'dungeon' || !state.dungeon) return state

      const spot = state.dungeon.spots.find((candidate) => candidate.uid === action.uid)
      if (!spot || !spot.found || spot.decision !== 'none') return state

      const result = sell(state.dungeon, state.hero, action.uid)

      return { ...state, dungeon: result.dungeon, hero: result.hero }
    }

    case 'defend': {
      if (state.phase !== 'boss' || !state.dungeon) return state

      const result = resolveBoss(state.dungeon, action.algorithm)
      const soldLessons = state.dungeon.spots
        .filter((spot) => spot.decision === 'sold')
        .map((spot) => lessonFor(spot.catalogId))
        .filter((lesson): lesson is string => lesson !== null)
      const lessons = result.victory
        ? state.lessons
        : [...new Set([...state.lessons, ...soldLessons])]

      return {
        ...state,
        phase: 'end',
        dungeon: { ...state.dungeon, integrity: result.integrity },
        won: result.victory,
        lessons,
      }
    }

    case 'alert': {
      if (state.phase !== 'dungeon' || !state.dungeon) return state

      return {
        ...state,
        dungeon: { ...state.dungeon, alert: state.dungeon.alert + action.n },
      }
    }

    case 'mods': {
      if (state.phase !== 'dungeon' || !state.dungeon) return state

      return {
        ...state,
        dungeon: {
          ...state.dungeon,
          mods: { tokens: action.mods.tokens, xpMult: action.mods.xpMult },
          alert: action.alert,
        },
      }
    }

    case 'retry': {
      if (state.phase !== 'end') return state

      return { ...state, phase: 'contract', dungeon: null, won: null, lessons: [] }
    }

    default:
      return state
  }
}
