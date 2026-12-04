import { z } from 'zod'
import { CATALOG } from '../core/dungeon'
import type { RoomId } from '../core/types'

const catalogIds = new Set(CATALOG.map((spot) => spot.id))

export const ContractSchema = z.object({
  companyId: z.string().min(1).max(80),
  name: z.string().min(1).max(80),
  story: z.string().min(1).max(400),
  worry: z.string().min(1).max(300),
  spots: z
    .array(z.string())
    .min(3)
    .max(5)
    .refine((ids) => ids.every((id) => catalogIds.has(id)), {
      message: 'unknown catalog id',
    }),
})

export type Contract = z.infer<typeof ContractSchema>

export const NpcSchema = z.object({
  greeting: z.string().min(1).max(280),
  contract: ContractSchema,
})

export type Npc = z.infer<typeof NpcSchema>

export const OracleLineSchema = z.object({
  text: z.string().min(1).max(240),
})

export type OracleLine = z.infer<typeof OracleLineSchema>

export const BOSS_STEPS = ['phish', 'malware', 'steal', 'spread'] as const

export type BossStep = (typeof BOSS_STEPS)[number]

export const BossMoveSchema = z.object({
  step: z.enum(BOSS_STEPS),
  line: z.string().min(1),
})

export type BossMove = z.infer<typeof BossMoveSchema>

export const ROOM_IDS = ['reception', 'server', 'vault', 'network'] as const

export const LensAnswerSchema = z.object({
  text: z.string().min(1),
  highlightRooms: z.array(z.enum(ROOM_IDS)),
})

export type LensAnswer = z.infer<typeof LensAnswerSchema>

export const JudgeSchema = z.object({
  matches: z.array(z.string()),
  quality: z.number().transform((value) =>
    Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0,
  ),
})

export type Judge = z.infer<typeof JudgeSchema>

export interface LensFacts {
  rooms: Array<{ room: RoomId; found: number; unfound: number; risk: number }>
  arcs: Array<{ from: RoomId; to: RoomId }>
  decoy: RoomId | null
  /** Rooms that inherited access from a sold weak account (Heir). */
  heirs?: RoomId[]
}
