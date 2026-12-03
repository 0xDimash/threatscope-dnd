import type { ZodType } from 'zod'

export interface PolicyOptions {
  timeoutMs?: number
  retries?: number
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  if (!Number.isFinite(ms)) return promise

  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

export async function withPolicy<T>(
  call: () => Promise<unknown>,
  schema: ZodType<T>,
  fallback: () => T,
  opts: PolicyOptions = {},
): Promise<T> {
  const timeoutMs = opts.timeoutMs ?? 6000
  const retries = opts.retries ?? 1

  const run = async (): Promise<T> => {
    let lastError: unknown = new Error('policy failed')

    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        const raw = await call()
        const parsed = schema.safeParse(raw)
        if (parsed.success) return parsed.data
        lastError = new Error('schema rejected the response')
      } catch (error) {
        lastError = error
      }
    }

    throw lastError
  }

  try {
    return await withTimeout(run(), timeoutMs)
  } catch {
    return fallback()
  }
}
