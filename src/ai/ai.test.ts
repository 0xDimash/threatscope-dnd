import { describe, expect, it, vi } from 'vitest'
import { CATALOG } from '../core/dungeon'
import { fallbackContract, fallbackNpc, fallbackNpcChat } from './fallback'
import { withPolicy } from './policy'
import { createAi, type Transport } from './roles'
import {
  BossMoveSchema,
  ContractSchema,
  JudgeSchema,
  LensAnswerSchema,
  NpcSchema,
  OracleLineSchema,
  type LensFacts,
} from './schemas'

const FACTS: LensFacts = {
  rooms: [
    { room: 'reception', found: 1, unfound: 2, risk: 10 },
    { room: 'server', found: 0, unfound: 3, risk: 40 },
    { room: 'vault', found: 1, unfound: 0, risk: 0 },
    { room: 'network', found: 0, unfound: 1, risk: 25 },
  ],
  arcs: [{ from: 'server', to: 'vault' }],
  decoy: null,
}

describe('withPolicy', () => {
  it('retries once before falling back', async () => {
    let attempts = 0

    const result = await withPolicy(
      async () => {
        attempts += 1
        throw new Error('boom')
      },
      ContractSchema,
      () => fallbackContract('en', 1),
    )

    expect(attempts).toBe(2)
    expect(ContractSchema.safeParse(result).success).toBe(true)
  })

  it('falls back when the response does not match the schema', async () => {
    let attempts = 0

    const result = await withPolicy(
      async () => {
        attempts += 1
        return { foo: 1 }
      },
      ContractSchema,
      () => fallbackContract('en', 1),
    )

    expect(attempts).toBe(2)
    expect(ContractSchema.safeParse(result).success).toBe(true)
  })

  it('returns the parsed value on the first valid attempt', async () => {
    let attempts = 0
    const contract = fallbackContract('en', 0)

    const result = await withPolicy(
      async () => {
        attempts += 1
        return contract
      },
      ContractSchema,
      () => fallbackContract('en', 1),
    )

    expect(attempts).toBe(1)
    expect(result).toEqual(contract)
  })

  it('falls back after the default 6000 ms timeout', async () => {
    vi.useFakeTimers()

    try {
      const pending = withPolicy(
        () => new Promise(() => undefined),
        ContractSchema,
        () => fallbackContract('en', 1),
      )

      await vi.advanceTimersByTimeAsync(6000)

      await expect(pending).resolves.toEqual(fallbackContract('en', 1))
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('offline mode', () => {
  const offline = createAi(null)

  it('resolves every method without throwing', async () => {
    await expect(offline.contract('en', 1)).resolves.toBeDefined()
    await expect(offline.oracle('en', 'search')).resolves.toBeDefined()
    await expect(offline.bossMove('en', 1)).resolves.toBeDefined()
    await expect(offline.askLens('en', 'where?', FACTS)).resolves.toBeDefined()
    await expect(offline.castFlavor('en', 'ai_scout')).resolves.toBeDefined()
    await expect(offline.judgeFix('en', 'fix it', FACTS)).resolves.toBeDefined()
  })

  it('returns schema-valid fallback data in every language', async () => {
    for (const lang of ['en', 'kk', 'ru'] as const) {
      const contract = await offline.contract(lang, 1)

      expect(ContractSchema.safeParse(contract).success).toBe(true)
      expect(contract.spots.length).toBeGreaterThanOrEqual(3)
      expect(OracleLineSchema.safeParse(await offline.oracle(lang, 'x')).success).toBe(true)
      expect(BossMoveSchema.safeParse(await offline.bossMove(lang, 0)).success).toBe(true)
      expect(LensAnswerSchema.safeParse(await offline.askLens(lang, 'x', FACTS)).success).toBe(
        true,
      )
      expect(JudgeSchema.safeParse(await offline.judgeFix(lang, 'x', FACTS)).success).toBe(true)
    }
  })

  it('highlights the riskiest room in the offline Lens answer', async () => {
    const answer = await offline.askLens('en', 'where?', FACTS)

    expect(answer.highlightRooms).toEqual(['server'])
    expect(answer.text).toContain('server')
  })
})

describe('createAi with a transport', () => {
  it('falls back when the transport rejects, after two attempts', async () => {
    let attempts = 0
    const transport: Transport = async () => {
      attempts += 1
      throw new Error('network down')
    }
    const ai = createAi(transport)

    const contract = await ai.contract('en', 2)

    expect(attempts).toBe(2)
    expect(ContractSchema.safeParse(contract).success).toBe(true)
  })

  it('falls back when the transport returns the wrong shape', async () => {
    const ai = createAi(async () => ({ foo: 1 }))

    await expect(ai.oracle('en', 'x')).resolves.toHaveProperty('text')
  })

  it('passes the role and payload to the transport', async () => {
    const calls: Array<{ role: string; payload: unknown }> = []
    const ai = createAi(async (role, payload) => {
      calls.push({ role, payload })
      return { text: 'ok' }
    })

    await ai.oracle('ru', 'search')

    expect(calls).toEqual([{ role: 'oracle', payload: { lang: 'ru', event: 'search' } }])
  })

  it('clamps judge quality into 0-1', async () => {
    const ai = createAi(async () => ({ matches: ['server'], quality: 7 }))
    const result = await ai.judgeFix('en', 'fix', FACTS)

    expect(result.quality).toBe(1)

    const low = createAi(async () => ({ matches: [], quality: -3 }))
    await expect(low.judgeFix('en', 'fix', FACTS)).resolves.toMatchObject({ quality: 0 })
  })

  it('rejects contracts with too many spots or unknown catalog ids', async () => {
    let calls = 0
    const nine = createAi(async () => {
      calls += 1
      return {
        companyId: 'c',
        name: 'n',
        story: 's',
        worry: 'w',
        spots: [
          'weak_password',
          'no_two_step',
          'phishing',
          'old_software',
          'shared_password',
          'too_many_admins',
          'no_backups',
          'exposed_backup',
          'ai_mistake',
        ],
      }
    })

    expect(ContractSchema.safeParse(await nine.contract('en', 1)).success).toBe(true)
    expect(calls).toBe(2)

    const unknown = createAi(async () => ({
      companyId: 'c',
      name: 'n',
      story: 's',
      worry: 'w',
      spots: ['weak_password', 'totally_fake', 'phishing'],
    }))

    expect(ContractSchema.safeParse(await unknown.contract('en', 1)).success).toBe(true)
  })

  it('falls back on a 500 character Oracle line', async () => {
    const ai = createAi(async () => ({ text: 'a'.repeat(500) }))
    const line = await ai.oracle('en', 'x')

    expect(line.text.length).toBeLessThanOrEqual(240)
  })

  it('falls back when the Lens answer highlights an unknown room', async () => {
    const ai = createAi(async () => ({ text: 'ok', highlightRooms: ['basement'] }))
    const answer = await ai.askLens('en', 'x', FACTS)

    expect(LensAnswerSchema.safeParse(answer).success).toBe(true)
    expect(answer.highlightRooms).not.toContain('basement')
  })
})

describe('npc role', () => {
  it('returns a schema-valid offline npc', async () => {
    const npc = await createAi(null).npc('en', 1)

    expect(NpcSchema.safeParse(npc).success).toBe(true)
    expect(npc).toEqual(fallbackNpc('en', 1))
  })

  it('falls back on every malformed reply', async () => {
    const contract = fallbackNpc('en', 1).contract
    const replies: unknown[] = [
      {},
      { greeting: 'a'.repeat(5000), contract },
      { greeting: 'hi', contract: { ...contract, spots: ['weak_password', 'totally_fake', 'phishing'] } },
      { greeting: 'hi' },
      'plain string',
    ]

    for (const reply of replies) {
      const ai = createAi(async () => reply)

      await expect(ai.npc('en', 1)).resolves.toEqual(fallbackNpc('en', 1))
    }
  })

  it('falls back when the transport never resolves', async () => {
    vi.useFakeTimers()

    try {
      const pending = createAi(() => new Promise(() => undefined)).npc('en', 1)

      await vi.advanceTimersByTimeAsync(6000)

      await expect(pending).resolves.toEqual(fallbackNpc('en', 1))
    } finally {
      vi.useRealTimers()
    }
  })

  it('passes a valid reply through unchanged', async () => {
    const valid = fallbackNpc('en', 4)
    const ai = createAi(async () => valid)

    await expect(ai.npc('en', 4)).resolves.toEqual(valid)
  })
})

describe('contract field caps', () => {
  const spots = ['weak_password', 'no_two_step', 'phishing']

  it('accepts fields at the limits', () => {
    const atLimit = {
      companyId: 'c'.repeat(80),
      name: 'n'.repeat(80),
      story: 's'.repeat(400),
      worry: 'w'.repeat(300),
      spots,
    }

    expect(ContractSchema.safeParse(atLimit).success).toBe(true)
  })

  it('rejects and falls back when a field is over the limit', async () => {
    const over = [
      { companyId: 'c'.repeat(81), name: 'n', story: 's', worry: 'w' },
      { companyId: 'c', name: 'n'.repeat(81), story: 's', worry: 'w' },
      { companyId: 'c', name: 'n', story: 's'.repeat(401), worry: 'w' },
      { companyId: 'c', name: 'n', story: 's', worry: 'w'.repeat(301) },
    ]

    for (const fields of over) {
      const ai = createAi(async () => ({ ...fields, spots }))

      await expect(ai.contract('en', 5)).resolves.toEqual(fallbackContract('en', 5))
    }
  })
})

describe('npcChat role', () => {
  it('returns schema-valid offline text in every language', async () => {
    for (const lang of ['en', 'kk', 'ru'] as const) {
      for (const question of [
        'where is the gate?',
        'should I report or sell?',
        'how do I find weak spots?',
        'what does the lens do?',
      ]) {
        const line = await createAi(null).npcChat(lang, question)

        expect(OracleLineSchema.safeParse(line).success, `${lang}:${question}`).toBe(true)
      }
    }
  })

  it('falls back on every malformed reply', async () => {
    const replies: unknown[] = [
      {},
      { text: '' },
      { text: 'a'.repeat(5000) },
      'plain string',
    ]

    for (const reply of replies) {
      const ai = createAi(async () => reply)
      await expect(ai.npcChat('en', 'hello')).resolves.toEqual(fallbackNpcChat('en', 'hello'))
    }
  })

  it('falls back when the transport never resolves', async () => {
    vi.useFakeTimers()

    try {
      const pending = createAi(() => new Promise(() => undefined)).npcChat('en', 'hello')

      await vi.advanceTimersByTimeAsync(6000)

      await expect(pending).resolves.toEqual(fallbackNpcChat('en', 'hello'))
    } finally {
      vi.useRealTimers()
    }
  })

  it('passes the question to the transport and trims it to 200 characters', async () => {
    const calls: Array<{ role: string; payload: unknown }> = []
    const ai = createAi(async (role, payload) => {
      calls.push({ role, payload })
      return { text: 'ok' }
    })

    await ai.npcChat('kk', 'q'.repeat(500))

    expect(calls[0].role).toBe('npcChat')
    expect(calls[0].payload).toEqual({ lang: 'kk', question: 'q'.repeat(200) })
  })

  it('picks fallback lines deterministically by question', () => {
    expect(fallbackNpcChat('en', 'gate')).toEqual(fallbackNpcChat('en', 'gate'))
  })
})

describe('fallback content', () => {
  it('validates in all three languages', () => {
    for (const lang of ['en', 'kk', 'ru'] as const) {
      expect(ContractSchema.safeParse(fallbackContract(lang, 1)).success).toBe(true)
    }
  })

  it('picks entries deterministically by seed', () => {
    expect(fallbackContract('en', 3)).toEqual(fallbackContract('en', 3))
  })

  it('returns a copy that cannot mutate the cache', () => {
    const first = fallbackContract('en', 0)
    first.spots[0] = 'data_leak'

    expect(fallbackContract('en', 0).spots[0]).not.toBe('data_leak')
  })

  it('builds schema-valid NPC offers from catalog spots in all languages', () => {
    const catalogIds = new Set(CATALOG.map((spot) => spot.id))

    for (const lang of ['en', 'kk', 'ru'] as const) {
      for (let seed = 0; seed <= 50; seed += 1) {
        const npc = fallbackNpc(lang, seed)

        expect(NpcSchema.safeParse(npc).success, `${lang}:${seed}`).toBe(true)
        for (const id of npc.contract.spots) {
          expect(catalogIds.has(id), `${lang}:${seed}:${id}`).toBe(true)
        }
      }
    }
  })
})
