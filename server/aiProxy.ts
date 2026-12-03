import type { IncomingMessage, ServerResponse } from 'node:http';
import { callModel } from '../electron/ai';

export interface ProxyResult {
  status: number;
  body: unknown;
}

export async function handleProxy(
  method: string,
  url: string,
  body: unknown,
  key: string | null,
  fetchImpl: typeof fetch = fetch,
): Promise<ProxyResult> {
  if (url === '/ai/status' && method === 'GET') {
    return { status: 200, body: { hasKey: typeof key === 'string' && key.length > 0 } };
  }

  if (url === '/ai' && method === 'POST') {
    if (!key) return { status: 503, body: { error: 'no key' } };

    const input = (body ?? {}) as { role?: unknown; payload?: unknown };
    if (typeof input.role !== 'string') return { status: 400, body: { error: 'bad request' } };

    try {
      return { status: 200, body: await callModel(input.role, input.payload, key, fetchImpl) };
    } catch {
      return { status: 502, body: { error: 'model failed' } };
    }
  }

  return { status: 404, body: { error: 'not found' } };
}

function send(res: ServerResponse, result: ProxyResult): void {
  res.statusCode = result.status;
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify(result.body));
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];

  for await (const chunk of req) {
    chunks.push(Buffer.from(chunk));
  }

  const raw = Buffer.concat(chunks).toString('utf8');
  if (raw.length === 0) return {};

  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function createAiProxy(key: () => string | null) {
  return async function aiProxy(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const method = req.method ?? 'GET';
    const body = method === 'POST' ? await readBody(req) : undefined;
    const result = await handleProxy(method, req.url ?? '/', body, key(), fetch);

    send(res, result);
  };
}
