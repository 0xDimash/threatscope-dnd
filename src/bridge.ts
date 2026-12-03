export interface Bridge {
  ai(role: string, payload: unknown): Promise<unknown>;
  hasKey(): Promise<boolean>;
  setKey(key: string): Promise<void>;
  clearKey(): Promise<void>;
}

declare global {
  interface Window {
    bridge?: Bridge;
  }
}

export function createWebBridge(fetchImpl: typeof fetch = fetch): Bridge {
  return {
    async ai(role, payload) {
      const response = await fetchImpl('/api/ai', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ role, payload }),
      });

      if (!response.ok) throw new Error('ai unavailable');

      return response.json();
    },

    async hasKey() {
      try {
        const response = await fetchImpl('/api/ai/status');
        if (!response.ok) return false;

        const data = (await response.json()) as { hasKey?: unknown };
        return data.hasKey === true;
      } catch {
        return false;
      }
    },

    // In the browser the key lives on the dev server, not in the page.
    async setKey() {},
    async clearKey() {},
  };
}

export function getBridge(): Bridge {
  if (typeof window !== 'undefined' && window.bridge) return window.bridge;
  return createWebBridge();
}
