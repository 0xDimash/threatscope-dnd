import { describe, expect, it } from 'vitest'
import { BossMoveSchema, ContractSchema, OracleLineSchema } from '../src/ai/schemas'
import { CATALOG } from '../src/core/dungeon'
import enCache from '../src/content/cache/en.json'
import kkCache from '../src/content/cache/kk.json'
import ruCache from '../src/content/cache/ru.json'
import enLessons from '../src/content/lessons.en.json'
import kkLessons from '../src/content/lessons.kk.json'
import ruLessons from '../src/content/lessons.ru.json'

const LANGS = ['en', 'kk', 'ru'] as const
const CACHES = { en: enCache, kk: kkCache, ru: ruCache }
const LESSONS = { en: enLessons, kk: kkLessons, ru: ruLessons }

// Cheap guard for the "no exploit steps" rule from the design.
const ATTACK_STEP = /\b(run|execute|payload|exploit code|inject .* into)\b/i

function collectStrings(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(collectStrings)
  if (value && typeof value === 'object') return Object.values(value).flatMap(collectStrings)
  return []
}

describe.each(LANGS)('offline cache (%s)', (lang) => {
  const cache = CACHES[lang]

  it('has at least 12 contracts, 10 oracle lines and 8 boss lines', () => {
    expect(cache.contracts.length).toBeGreaterThanOrEqual(12)
    expect(cache.oracle.length).toBeGreaterThanOrEqual(10)
    expect(cache.boss.length).toBeGreaterThanOrEqual(8)
  })

  it('validates every entry with the shared schemas', () => {
    for (const contract of cache.contracts) {
      expect(ContractSchema.safeParse(contract).success).toBe(true)
    }

    for (const line of cache.oracle) {
      expect(OracleLineSchema.safeParse(line).success).toBe(true)
    }

    for (const move of cache.boss) {
      expect(BossMoveSchema.safeParse(move).success).toBe(true)
    }
  })

  it('uses unique company ids and only known weak spots', () => {
    const ids = cache.contracts.map((contract) => contract.companyId)
    expect(new Set(ids).size).toBe(ids.length)

    const known = new Set(CATALOG.map((spot) => spot.id))
    for (const contract of cache.contracts) {
      for (const spot of contract.spots) {
        expect(known.has(spot)).toBe(true)
      }
    }
  })

  it('covers all four boss steps', () => {
    expect(new Set(cache.boss.map((move) => move.step))).toEqual(
      new Set(['phish', 'malware', 'steal', 'spread']),
    )
  })

  it('has no attack-step wording', () => {
    const lines = [...collectStrings(cache), ...collectStrings(LESSONS[lang])]
    const hits = lines.filter((line) => ATTACK_STEP.test(line))

    expect(hits).toEqual([])
  })
})

describe('lessons', () => {
  it('has a text, a real-world tag and a fix for every catalog entry in every language', () => {
    for (const lang of LANGS) {
      const lessons = LESSONS[lang] as Record<string, { text: string; real: string; fix: string }>

      for (const spot of CATALOG) {
        const lesson = lessons[spot.lessonKey]

        expect(lesson, `${lang} is missing ${spot.lessonKey}`).toBeDefined()
        expect(lesson.text.length).toBeGreaterThan(0)
        expect(lesson.real.length).toBeGreaterThan(0)
        expect(lesson.fix.length).toBeGreaterThan(0)
      }
    }
  })

  it('does not leave an empty string anywhere', () => {
    for (const lang of LANGS) {
      const lines = collectStrings(LESSONS[lang])
      expect(lines.length).toBeGreaterThan(0)
      expect(lines.every((line) => line.trim().length > 0)).toBe(true)
    }
  })
})
