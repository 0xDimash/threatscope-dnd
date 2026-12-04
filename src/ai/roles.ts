import type { Lang } from '../core/types'
import {
  BossMoveSchema,
  ContractSchema,
  JudgeSchema,
  LensAnswerSchema,
  NpcSchema,
  OracleLineSchema,
  type BossMove,
  type Contract,
  type Judge,
  type LensAnswer,
  type LensFacts,
  type Npc,
  type OracleLine,
} from './schemas'
import { withPolicy } from './policy'
import {
  fallbackBossMove,
  fallbackCastFlavor,
  fallbackContract,
  fallbackJudge,
  fallbackLens,
  fallbackNpc,
  fallbackNpcChat,
  fallbackOracle,
} from './fallback'

export type Transport = (role: string, payload: unknown) => Promise<unknown>

export interface Ai {
  contract(lang: Lang, seed: number): Promise<Contract>
  npc(lang: Lang, seed: number): Promise<Npc>
  npcChat(lang: Lang, question: string): Promise<OracleLine>
  oracle(lang: Lang, event: string): Promise<OracleLine>
  bossMove(lang: Lang, round: number): Promise<BossMove>
  askLens(lang: Lang, question: string, facts: LensFacts): Promise<LensAnswer>
  castFlavor(lang: Lang, spellId: string): Promise<OracleLine>
  judgeFix(lang: Lang, text: string, facts: LensFacts): Promise<Judge>
}

export function createAi(transport: Transport | null): Ai {
  if (!transport) {
    return {
      contract: async (lang, seed) => fallbackContract(lang, seed),
      npc: async (lang, seed) => fallbackNpc(lang, seed),
      npcChat: async (lang, question) => fallbackNpcChat(lang, question),
      oracle: async (lang, event) => fallbackOracle(lang, event),
      bossMove: async (lang, round) => fallbackBossMove(lang, round),
      askLens: async (lang, _question, facts) => fallbackLens(lang, facts),
      castFlavor: async (lang, spellId) => fallbackCastFlavor(lang, spellId),
      judgeFix: async (lang, text, facts) => fallbackJudge(lang, text, facts),
    }
  }

  return {
    contract: (lang, seed) =>
      withPolicy(
        () => transport('contract', { lang, seed }),
        ContractSchema,
        () => fallbackContract(lang, seed),
      ),
    npc: (lang, seed) =>
      withPolicy(
        () => transport('npc', { lang, seed }),
        NpcSchema,
        () => fallbackNpc(lang, seed),
      ),
    npcChat: (lang, question) =>
      withPolicy(
        () => transport('npcChat', { lang, question: question.slice(0, 200) }),
        OracleLineSchema,
        () => fallbackNpcChat(lang, question),
      ),
    oracle: (lang, event) =>
      withPolicy(
        () => transport('oracle', { lang, event }),
        OracleLineSchema,
        () => fallbackOracle(lang, event),
      ),
    bossMove: (lang, round) =>
      withPolicy(
        () => transport('bossMove', { lang, round }),
        BossMoveSchema,
        () => fallbackBossMove(lang, round),
      ),
    askLens: (lang, question, facts) =>
      withPolicy(
        () => transport('askLens', { lang, question, facts }),
        LensAnswerSchema,
        () => fallbackLens(lang, facts),
      ),
    castFlavor: (lang, spellId) =>
      withPolicy(
        () => transport('castFlavor', { lang, spellId }),
        OracleLineSchema,
        () => fallbackCastFlavor(lang, spellId),
      ),
    judgeFix: (lang, text, facts) =>
      withPolicy(
        () => transport('judgeFix', { lang, text, facts }),
        JudgeSchema,
        () => fallbackJudge(lang, text, facts),
      ),
  }
}
