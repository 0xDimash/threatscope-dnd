import type { Ai } from '../ai/roles'
import type { LensAnswer, LensFacts } from '../ai/schemas'
import type { Dungeon } from './dungeon'
import { ROOM_ORDER } from './types'
import type { Lang } from './types'

export type { LensFacts } from '../ai/schemas'

const ASK_ME: Record<Lang, string> = {
  en: 'Ask me something about this dungeon and I will look.',
  kk: 'Бұл зындан туралы бірдеңе сұраңыз, мен қараймын.',
  ru: 'Спросите меня о подземелье, и я посмотрю.',
}

const REFUSAL: Record<Lang, string> = {
  en: 'I can only answer questions about this dungeon.',
  kk: 'Мен тек осы зындан туралы сұрақтарға жауап бере аламын.',
  ru: 'Я отвечаю только на вопросы об этом подземелье.',
}

const SECRET_PATTERN = /sk-ant|api[ _-]?key/i

const QUESTION_LIMIT = 300

export function buildFacts(d: Dungeon): LensFacts {
  const rooms = ROOM_ORDER.map((room) => {
    const inRoom = d.spots.filter((spot) => spot.room === room)
    const found = inRoom.filter((spot) => spot.found).length
    const unfound = inRoom.length - found

    return { room, found, unfound, risk: Math.min(100, 25 * unfound) }
  })

  const soldRooms = ROOM_ORDER.filter((room) =>
    d.spots.some((spot) => spot.room === room && spot.decision === 'sold'),
  )
  const seen = new Set<string>()
  const arcs: LensFacts['arcs'] = []

  for (const room of soldRooms) {
    const start = ROOM_ORDER.indexOf(room)

    // The Bad Hacker ricochets through three following rooms at most.
    for (let hop = 1; hop <= 3; hop += 1) {
      const from = ROOM_ORDER[start + hop - 1]
      const to = ROOM_ORDER[start + hop]
      if (!from || !to) break

      const key = `${from}->${to}`
      if (seen.has(key)) continue
      seen.add(key)
      arcs.push({ from, to })
    }
  }

  return { rooms, arcs, decoy: null }
}

export function sanitizeQuestion(s: string): string {
  return s.trim().replace(/\s+/g, ' ').slice(0, QUESTION_LIMIT)
}

export async function askLens(
  ai: Ai,
  lang: Lang,
  d: Dungeon,
  question: string,
): Promise<LensAnswer> {
  const safe = sanitizeQuestion(question)

  if (safe.length === 0) {
    return { text: ASK_ME[lang], highlightRooms: [] }
  }

  const answer = await ai.askLens(lang, safe, buildFacts(d))

  if (SECRET_PATTERN.test(answer.text)) {
    return { ...answer, text: REFUSAL[lang], highlightRooms: [] }
  }

  return answer
}
