import enCache from '../content/cache/en.json'
import kkCache from '../content/cache/kk.json'
import ruCache from '../content/cache/ru.json'
import type { Lang, RoomId } from '../core/types'
import {
  BossMoveSchema,
  ContractSchema,
  OracleLineSchema,
  type BossMove,
  type Contract,
  type Judge,
  type LensAnswer,
  type LensFacts,
  type Npc,
  type OracleLine,
} from './schemas'

interface CacheFile {
  contracts: Contract[]
  oracle: OracleLine[]
  boss: BossMove[]
}

const CACHE: Record<Lang, CacheFile> = {
  en: enCache as unknown as CacheFile,
  kk: kkCache as unknown as CacheFile,
  ru: ruCache as unknown as CacheFile,
}

const DEFAULT_CONTRACT: Contract = {
  companyId: 'fallback-1',
  name: 'ThreatScope Labs',
  story: 'A small company with big plans and a very old server.',
  worry: 'The team is growing faster than its passwords.',
  spots: ['weak_password', 'no_two_step', 'phishing'],
}

const DEFAULT_ORACLE: Record<Lang, string> = {
  en: 'The logs never lie. People do.',
  kk: 'Журналдар ешқашан өтірік айтпайды. Адамдар айтады.',
  ru: 'Журналы никогда не врут. Люди врут.',
}

const DEFAULT_BOSS: Record<Lang, BossMove> = {
  en: { step: 'phish', line: 'Your weak password is my front door.' },
  kk: { step: 'phish', line: 'Әлсіз құпия сөз — менің ашық есігім.' },
  ru: { step: 'phish', line: 'Твой слабый пароль — моя открытая дверь.' },
}

const LENS_TEXT: Record<Lang, string> = {
  en: 'The risk is highest in {room}. Follow the arcs before you move.',
  kk: 'Ең үлкен тәуекел — {room}.',
  ru: 'Наибольший риск — {room}.',
}

function pick<T>(list: T[], seed: number): T {
  return list[Math.abs(seed) % list.length]
}

function hashString(value: string): number {
  let hash = 0
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

function validContracts(lang: Lang): Contract[] {
  const parsed = CACHE[lang].contracts
    .filter((entry) => ContractSchema.safeParse(entry).success)
    .map((entry) => ContractSchema.parse(entry))

  return parsed.length > 0 ? parsed : [DEFAULT_CONTRACT]
}

function validOracle(lang: Lang): OracleLine[] {
  const parsed = CACHE[lang].oracle
    .filter((entry) => OracleLineSchema.safeParse(entry).success)
    .map((entry) => OracleLineSchema.parse(entry))

  return parsed.length > 0 ? parsed : [{ text: DEFAULT_ORACLE[lang] }]
}

function validBoss(lang: Lang): BossMove[] {
  const parsed = CACHE[lang].boss
    .filter((entry) => BossMoveSchema.safeParse(entry).success)
    .map((entry) => BossMoveSchema.parse(entry))

  return parsed.length > 0 ? parsed : [DEFAULT_BOSS[lang]]
}

export const NPC_GREETINGS: Record<Lang, string[]> = {
  en: [
    'Welcome, hacker. The guild has a quiet job for careful hands.',
    'Mira of the scribes, at your service. Our village needs your eye for weak doors.',
    'Good to see you. The guild wrote a contract that suits your talents.',
  ],
  kk: [
    'Қош келдің, хакер. Гилдияда абай қолдарға арналған тыныш жұмыс бар.',
    'Мира, жазушылар гильдиясынан, қызметіңде. Ауылыма әлсіз есіктерді табатын көз керек.',
    'Көргеніме қуаныштымын. Гилдия саған лайық келісім жазды.',
  ],
  ru: [
    'Приветствую, хакер. У гильдии есть тихая работа для осторожных рук.',
    'Мира, писарь гильдии, к твоим услугам. Деревне нужен твой глаз на слабые двери.',
    'Рад видеть. Гильдия написала контракт, который подойдёт твоим талантам.',
  ],
}

export const NPC_CHAT: Record<Lang, string[]> = {
  en: [
    'Look for weak spots in every room. A careful search turns a small hole into a lesson.',
    'Report what you find: trust and XP grow. Selling pays gold, but the bad hacker learns too.',
    'The gate waits past the village. Follow the compass arrow, and the beacon will guide you home.',
    'The ThreatScope Lens shows where the risk is highest. Spend a Token when you feel lost.',
  ],
  kk: [
    'Әр бөлмеде әлсіз жерлерді ізде. Мұқият іздеу кішкене саңылауды сабаққа айналдырады.',
    'Тапқаныңды хабарла: сенім мен тәжірибе өседі. Сату алтын әкеледі, бірақ жаман хакер де біледі.',
    'Қақпа ауылдың артында күтіп тұр. Көрсеткіні ізде, шам сені үйге қайтарады.',
    'ThreatScope Lens қай жерде қауіп үлкен екенін көрсетеді. Адасып қалсаң, бір Токен жұмса.',
  ],
  ru: [
    'Ищи слабые места в каждой комнате. Внимательный поиск превращает маленькую дыру в урок.',
    'Сообщай о находках: растут доверие и опыт. Продажа даёт золото, но и плохой хакер узнаёт.',
    'Ворота ждут за деревней. Иди за стрелкой, а маяк укажет путь домой.',
    'Линза ThreatScope показывает, где риск выше всего. Потрать Токен, если потерялся.',
  ],
}

export function fallbackContract(lang: Lang, seed: number): Contract {
  const contract = pick(validContracts(lang), seed)

  return { ...contract, spots: [...contract.spots] }
}

export function fallbackNpcChat(lang: Lang, question: string): OracleLine {
  return { text: pick(NPC_CHAT[lang], hashString(question)) }
}

export function fallbackOracle(lang: Lang, event: string): OracleLine {
  return pick(validOracle(lang), hashString(event))
}

export function fallbackBossMove(lang: Lang, round: number): BossMove {
  return pick(validBoss(lang), round)
}

export function fallbackNpc(lang: Lang, seed: number): Npc {
  return {
    greeting: pick(NPC_GREETINGS[lang], seed),
    contract: fallbackContract(lang, seed),
  }
}

export function fallbackCastFlavor(lang: Lang, spellId: string): OracleLine {
  return pick(validOracle(lang), hashString(spellId))
}

export function fallbackLens(lang: Lang, facts: LensFacts): LensAnswer {
  const top = [...facts.rooms].sort((a, b) => b.risk - a.risk)[0]
  const room: RoomId | null = top && top.risk > 0 ? top.room : null
  const label =
    room ?? (lang === 'kk' ? 'бүкіл зындан' : lang === 'ru' ? 'всё подземелье' : 'the dungeon')

  return {
    text: LENS_TEXT[lang].replace('{room}', label),
    highlightRooms: room ? [room] : [],
  }
}

export function fallbackJudge(_lang: Lang, _text: string, _facts: LensFacts): Judge {
  return { matches: [], quality: 0.5 }
}
