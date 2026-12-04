import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { audioContext } from './sound';
import { chooseClock, createMusic, layersFor, pickMode, scheduleAhead, STEP } from './music';

vi.mock('./sound', () => ({
  audioContext: vi.fn(() => null),
  isMuted: vi.fn(() => false),
}));

describe('music', () => {
  it('layersFor keeps the kick always on', () => {
    for (const streak of [0, 1, 3, 6, 20]) {
      expect(layersFor(streak, 0).kick, `streak ${streak}`).toBe(true);
    }
  });

  it('layersFor adds layers as the streak grows', () => {
    expect(layersFor(0, 0)).toMatchObject({ bass: false, hat: false, arp: false });
    expect(layersFor(1, 0)).toMatchObject({ bass: true, hat: false, arp: false });
    expect(layersFor(2, 0)).toMatchObject({ hat: false, arp: false });
    expect(layersFor(3, 0)).toMatchObject({ hat: true, arp: false });
    expect(layersFor(5, 0)).toMatchObject({ arp: false });
    expect(layersFor(6, 0)).toMatchObject({ arp: true });
  });

  it('layersFor adds drone and tension as alarm rises', () => {
    expect(layersFor(0, 20)).toMatchObject({ drone: false, tension: 0 });
    expect(layersFor(0, 30)).toMatchObject({ drone: true, tension: 0 });
    expect(layersFor(0, 50)).toMatchObject({ drone: true, tension: 1 });
    expect(layersFor(0, 74)).toMatchObject({ tension: 1 });
    expect(layersFor(0, 75)).toMatchObject({ drone: true, tension: 2 });
  });

  it('scheduleAhead returns steps STEP apart up to the lookahead', () => {
    expect(STEP).toBe(0.25);
    const r = scheduleAhead(0.1, 0, 1);
    expect(r.steps.map((s) => s.index)).toEqual([0, 1, 2, 3]);
    expect(r.steps).toHaveLength(4);
    expect(r.steps[0].time).toBeCloseTo(0.1);
    expect(r.steps[1].time).toBeCloseTo(0.35);
    expect(r.steps[2].time).toBeCloseTo(0.6);
    expect(r.steps[3].time).toBeCloseTo(0.85);
    for (let i = 1; i < r.steps.length; i++) {
      expect(r.steps[i].time - r.steps[i - 1].time).toBeCloseTo(STEP);
    }
    expect(r.next).toBeCloseTo(1.1);
  });

  it('scheduleAhead returns nothing when next is beyond the lookahead', () => {
    const r = scheduleAhead(2, 0, 1);
    expect(r.steps).toEqual([]);
    expect(r.next).toBeCloseTo(2);
  });

  it('chooseClock uses audio only when the context is running', () => {
    expect(chooseClock(null)).toBe('performance');
    expect(chooseClock({ state: 'suspended', currentTime: 3 })).toBe('performance');
    expect(chooseClock({ state: 'closed', currentTime: 0 })).toBe('performance');
    expect(chooseClock({ state: 'running', currentTime: 3 })).toBe('audio');
  });

  it('pickMode treats a suspended context as audio only after a resume', () => {
    expect(pickMode(null, false)).toBe('performance');
    expect(pickMode('running', false)).toBe('audio');
    expect(pickMode('suspended', false)).toBe('performance');
    expect(pickMode('suspended', true)).toBe('audio');
    expect(pickMode('closed', true)).toBe('performance');
  });
});

describe('createMusic', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(audioContext).mockReturnValue(null);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  function suspendedContext(): { ctx: AudioContext; resume: () => void } {
    let settle: () => void = () => {};
    const ctx = {
      state: 'suspended',
      currentTime: 5,
      resume: vi.fn(
        () =>
          new Promise<void>((resolve) => {
            settle = resolve;
          }),
      ),
    } as unknown as AudioContext;
    return { ctx, resume: () => settle() };
  }

  it('does not start until resume settles', async () => {
    const { ctx, resume } = suspendedContext();
    vi.mocked(audioContext).mockReturnValue(ctx);
    const music = createMusic();
    music.start();
    expect(music.running).toBe(false);
    resume();
    await Promise.resolve();
    expect(music.running).toBe(true);
    music.stop();
  });

  it('stop cancels a start that is still waiting for resume', async () => {
    const { ctx, resume } = suspendedContext();
    vi.mocked(audioContext).mockReturnValue(ctx);
    const music = createMusic();
    music.start();
    music.stop();
    resume();
    await Promise.resolve();
    vi.advanceTimersByTime(300);
    expect(music.running).toBe(false);
  });
});
