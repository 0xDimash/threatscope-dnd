import { beforeEach, describe, expect, it, vi } from 'vitest';

function makeStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    length: 0,
  } as Storage;
}

describe('sound', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('every sound has notes with sane values', async () => {
    const { SOUNDS } = await import('./sound');
    for (const [name, notes] of Object.entries(SOUNDS)) {
      expect(notes.length, name).toBeGreaterThan(0);
      for (const n of notes) {
        expect(n.freq).toBeGreaterThan(20);
        expect(n.dur).toBeGreaterThan(0);
        expect(n.gain).toBeGreaterThan(0);
        expect(n.gain).toBeLessThanOrEqual(0.3);
      }
    }
    expect(Object.keys(SOUNDS).sort()).toEqual([
      'bossDoor',
      'bump',
      'doorBoom',
      'find',
      'gateLocked',
      'gateOpen',
      'hit',
      'levelup',
      'report',
      'roll',
      'sell',
      'step',
    ]);
  });

  it('noise bursts are sane and belong to real sounds', async () => {
    const { NOISE, SOUNDS } = await import('./sound');
    for (const [name, bursts] of Object.entries(NOISE)) {
      expect(Object.keys(SOUNDS)).toContain(name);
      for (const b of bursts ?? []) {
        expect(b.dur).toBeGreaterThan(0);
        expect(b.gain).toBeGreaterThan(0);
        expect(b.gain).toBeLessThanOrEqual(0.7);
        expect(b.from).toBeGreaterThan(20);
        expect(b.to).toBeGreaterThan(20);
      }
    }
  });

  it('parseMuted accepts only "1"', async () => {
    const { parseMuted } = await import('./sound');
    expect(parseMuted('1')).toBe(true);
    expect(parseMuted('0')).toBe(false);
    expect(parseMuted(null)).toBe(false);
    expect(parseMuted('garbage')).toBe(false);
  });

  it('is on by default and the mute choice survives a reload', async () => {
    vi.stubGlobal('localStorage', makeStorage());
    let s = await import('./sound');
    expect(s.isMuted()).toBe(false);
    s.setMuted(true);
    expect(s.isMuted()).toBe(true);
    vi.resetModules();
    s = await import('./sound');
    expect(s.isMuted()).toBe(true);
  });

  it('play does nothing without Web Audio and nothing when muted', async () => {
    vi.stubGlobal('localStorage', makeStorage());
    const s = await import('./sound');
    expect(() => s.play('find')).not.toThrow();

    const create = vi.fn();
    class FakeCtx {
      state = 'running';
      currentTime = 0;
      constructor() {
        create();
      }
    }
    vi.stubGlobal('window', { AudioContext: FakeCtx });
    s.setMuted(true);
    s.play('find');
    s.startHum();
    expect(create).not.toHaveBeenCalled();
  });

  it('play schedules one oscillator per note when sound is on', async () => {
    vi.stubGlobal('localStorage', makeStorage());
    const started: number[] = [];
    const node = () => ({ connect: (n: unknown) => n, disconnect() {}, gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, value: 0 } });
    class FakeCtx {
      state = 'running';
      currentTime = 0;
      destination = {};
      createOscillator() {
        return { ...node(), type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, value: 0 }, start: (t: number) => started.push(t), stop() {} };
      }
      createGain() {
        return node();
      }
      createDynamicsCompressor() {
        const p = () => ({ value: 0 });
        return { ...node(), context: this, threshold: p(), knee: p(), ratio: p(), attack: p(), release: p() };
      }
    }
    vi.stubGlobal('window', { AudioContext: FakeCtx });
    const s = await import('./sound');
    s.play('report');
    expect(started.length).toBe(s.SOUNDS.report.length);
  });
});
