import fs from 'node:fs'
import path from 'node:path'
import { BossMoveSchema, ContractSchema, OracleLineSchema } from '../src/ai/schemas'
import type { BossMove, Contract, OracleLine } from '../src/ai/schemas'
import { CATALOG } from '../src/core/dungeon'
import enCache from '../src/content/cache/en.json'
import kkCache from '../src/content/cache/kk.json'
import ruCache from '../src/content/cache/ru.json'
import en from '../src/i18n/en.json'
import kk from '../src/i18n/kk.json'
import ru from '../src/i18n/ru.json'

type Lang = 'en' | 'kk' | 'ru'

interface CacheFile {
  contracts: Contract[]
  oracle: OracleLine[]
  boss: BossMove[]
}

interface Lesson {
  text: string
  real: string
  fix: string
}

const LANGS: Lang[] = ['en', 'kk', 'ru']
// npm runs scripts from the package root; the bundled copy lives in node_modules/.cache.
const ROOT = process.cwd()

const DICTS: Record<Lang, Record<string, string>> = {
  en: en as Record<string, string>,
  kk: kk as Record<string, string>,
  ru: ru as Record<string, string>,
}

// Curated content lives in the cache files; the generator validates it and
// refuses to write anything that would break the game at runtime.
interface CacheSeed {
  contracts: unknown[]
  oracle: unknown[]
  boss: unknown[]
}

const CACHE_SEED: Record<Lang, CacheSeed> = {
  en: enCache,
  kk: kkCache,
  ru: ruCache,
}

const MINIMUM = { contracts: 12, oracle: 10, boss: 8 }

function buildCache(lang: Lang): CacheFile {
  const seed = CACHE_SEED[lang]

  if (seed.contracts.length < MINIMUM.contracts) {
    throw new Error(`${lang}: need at least ${MINIMUM.contracts} contracts`)
  }
  if (seed.oracle.length < MINIMUM.oracle) {
    throw new Error(`${lang}: need at least ${MINIMUM.oracle} oracle lines`)
  }
  if (seed.boss.length < MINIMUM.boss) {
    throw new Error(`${lang}: need at least ${MINIMUM.boss} boss lines`)
  }

  return {
    contracts: seed.contracts.map((entry) => ContractSchema.parse(entry)),
    oracle: seed.oracle.map((entry) => OracleLineSchema.parse(entry)),
    boss: seed.boss.map((entry) => BossMoveSchema.parse(entry)),
  }
}

function buildLessons(lang: Lang): Record<string, Lesson> {
  const dict = DICTS[lang]
  const lessons: Record<string, Lesson> = {}

  for (const spot of CATALOG) {
    const text = dict[spot.lessonKey]
    const real = dict[`${spot.lessonKey}.real`]
    const fix = dict[`${spot.lessonKey}.fix`]

    if (!text || !real || !fix) {
      throw new Error(`missing lesson ${spot.lessonKey} in ${lang}`)
    }

    lessons[spot.lessonKey] = { text, real, fix }
  }

  return lessons
}

function writeJson(relativePath: string, value: unknown): void {
  const target = path.join(ROOT, relativePath)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, `${JSON.stringify(value, null, 2)}\n`)
}

function main(): void {
  for (const lang of LANGS) {
    const cache = buildCache(lang)
    const lessons = buildLessons(lang)

    writeJson(`src/content/cache/${lang}.json`, cache)
    writeJson(`src/content/lessons.${lang}.json`, lessons)

    console.log(
      `${lang}: ${cache.contracts.length} contracts, ${cache.oracle.length} oracle lines, ` +
        `${cache.boss.length} boss lines, ${Object.keys(lessons).length} lessons`,
    )
  }
}

main()
