import type { Lang } from '../core/types'
import {
  BossMoveSchema,
  ContractSchema,
  JudgeSchema,
  LensAnswerSchema,
  OracleLineSchema,
  type BossMove,
  type Contract,
  type Judge,
  type LensAnswer,
  type LensFacts,
  type OracleLine,
} from './schemas'
import { withPolicy } from './policy'
import {
  fallbackBossMove,
  fallbackCastFlavor,
  fallbackContract,
  fallbackJudge,
  fallbackLens,
  fallbackOracle,
} from './fallback'

export type Transport = (role: string, payload: unknown) => Promise<unknown>

export interface Ai {
  contract(lang: Lang, seed: number): Promise<Contract>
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
