import { describe, expect, it } from 'vitest'
import en from '../i18n/en.json'
import kk from '../i18n/kk.json'
import ru from '../i18n/ru.json'
import { CANONICAL } from './boss'
import { dispatch } from './game'
import type { Action, GameState } from './game'
import { canLearn } from './skills'
import { quickMission } from './quick'
import type { Rng } from './types'

const fixed = (roll: number): Rng => () => (roll - 1) / 20

function dungeonOf(state: GameState) {
  if (!state.dungeon) throw new Error('no dungeon')
  return state.dungeon
}

function foundUid(state: GameState): string {
  const spot = dungeonOf(state).spots.find(
    (candidate) => candidate.room === dungeonOf(state).room && candidate.found && candidate.decision === 'none',
  )
  if (!spot) throw new Error('no found spot to decide')
  return spot.uid
}

describe('quickMission', () => {
  it('returns a ready level 1 Aru in a three-room dungeon', () => {
    const state = quickMission('en')

    expect(state.phase).toBe('dungeon')
    expect(state.hero).toMatchObject({
      name: 'Aru',
      cls: 'scout',
      level: 1,
      xp: 70,
      skillPoints: 1,
      skills: ['log_reader_ai', 'ai_scout'],
    })
    expect(new Set(dungeonOf(state).spots.map((spot) => spot.room))).toEqual(
      new Set(['reception', 'server', 'network']),
    )
    expect(dungeonOf(state).spots).toHaveLength(3)
  })

  it('levels up on the first report and unlocks the Lens', () => {
    const rng = fixed(20)
    let state = quickMission('en')

    state = dispatch(state, { type: 'search' }, rng)
    state = dispatch(state, { type: 'report', uid: foundUid(state) }, rng)

    expect(state.hero.level).toBe(2)
    expect(state.hero.skillPoints).toBe(2)
    expect(canLearn(state.hero, 'threatscope_lens')).toBe(true)
  })

  it('reaches the end in a short scripted run', () => {
    const rng = fixed(20)
    let state = quickMission('en')
    let actions = 0
    const act = (action: Action): void => {
      state = dispatch(state, action, rng)
      actions += 1
    }

    act({ type: 'search' })
    act({ type: 'report', uid: foundUid(state) })
    act({ type: 'next' })
    act({ type: 'search' })
    act({ type: 'sell', uid: foundUid(state) })
    act({ type: 'next' })
    expect(dungeonOf(state).room).toBe('network')
    act({ type: 'search' })
    act({ type: 'report', uid: foundUid(state) })
    act({ type: 'next' })
    expect(state.phase).toBe('boss')
    act({ type: 'defend', algorithm: CANONICAL })

    expect(state.phase).toBe('end')
    expect(state.won).toBe(true)
    expect(actions).toBeLessThan(25)
  })

  it('has its title string in all three languages', () => {
    const dicts: Array<Record<string, string>> = [
      en as Record<string, string>,
      kk as Record<string, string>,
      ru as Record<string, string>,
    ]

    for (const dict of dicts) {
      expect(dict['title.quick']).toBeTruthy()
    }
  })
})
