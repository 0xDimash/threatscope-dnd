import { describe, it, expect, vi, beforeEach } from 'vitest';

function makeStorage(initial?: Map<string, string>) {
  const store = initial ?? new Map<string, string>();
  return {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    store,
  };
}

describe('quality', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it('QUALITY values', async () => {
    vi.resetModules();
    const { QUALITY } = await import('./quality');
    expect(QUALITY.high).toEqual({
      bloom: true,
      bloomScale: 1,
      grain: true,
      particles: 600,
      scanlines: true,
      post: true,
      simpleFx: false,
    });
    expect(QUALITY.low).toEqual({
      bloom: false,
      bloomScale: 0.5,
      grain: false,
      particles: 0,
      scanlines: false,
      post: false,
      simpleFx: true,
    });
  });

  it('parseQuality', async () => {
    vi.resetModules();
    const { parseQuality } = await import('./quality');
    expect(parseQuality('garbage')).toBe('high');
    expect(parseQuality('low')).toBe('low');
    expect(parseQuality('high')).toBe('high');
    expect(parseQuality(undefined)).toBe('high');
  });

  it('set then get', async () => {
    const fake = makeStorage();
    vi.stubGlobal('localStorage', fake);
    vi.resetModules();
    const { setQuality, getQuality } = await import('./quality');
    setQuality('low');
    expect(getQuality()).toBe('low');
  });

  it('survives reload', async () => {
    const fake = makeStorage();
    vi.stubGlobal('localStorage', fake);
    vi.resetModules();
    const first = await import('./quality');
    first.setQuality('low');
    vi.resetModules();
    const second = await import('./quality');
    expect(second.getQuality()).toBe('low');
  });

  it('throwing storage does not throw and keeps in-memory', async () => {
    const throwing = {
      getItem: () => {
        throw new Error('boom');
      },
      setItem: () => {
        throw new Error('boom');
      },
    };
    vi.stubGlobal('localStorage', throwing);
    vi.resetModules();
    const { getQuality, setQuality } = await import('./quality');
    expect(() => getQuality()).not.toThrow();
    expect(getQuality()).toBe('high');
    expect(() => setQuality('low')).not.toThrow();
    expect(getQuality()).toBe('low');
  });

  it('dispatches quality-changed event', async () => {
    const fake = makeStorage();
    vi.stubGlobal('localStorage', fake);
    const dispatchEvent = vi.fn();
    vi.stubGlobal('window', { dispatchEvent });
    vi.resetModules();
    const { setQuality } = await import('./quality');
    setQuality('low');
    expect(dispatchEvent).toHaveBeenCalled();
    const ev = dispatchEvent.mock.calls[0][0];
    expect(ev.type).toBe('quality-changed');
    expect(ev.detail).toBe('low');
  });
});
