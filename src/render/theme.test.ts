import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyTheme, getTheme, initTheme, parseTheme, setTheme } from './theme';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('parseTheme', () => {
  it('accepts day and falls back to night', () => {
    expect(parseTheme('day')).toBe('day');
    expect(parseTheme('night')).toBe('night');
    expect(parseTheme('garbage')).toBe('night');
    expect(parseTheme(null)).toBe('night');
  });
});

describe('applyTheme', () => {
  it('writes the theme to the document element', () => {
    const dataset: Record<string, string> = {};
    vi.stubGlobal('document', { documentElement: { dataset } });

    applyTheme('day');

    expect(dataset.theme).toBe('day');
  });
});

describe('theme storage', () => {
  function fakeWindow(): { store: Map<string, string>; dispatch: ReturnType<typeof vi.fn> } {
    const store = new Map<string, string>();
    const dispatch = vi.fn();
    const dataset: Record<string, string> = {};

    vi.stubGlobal('document', { documentElement: { dataset } });
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => void store.set(key, value),
      },
      dispatchEvent: dispatch,
    });

    return { store, dispatch };
  }

  it('persists the choice and emits an event', () => {
    const { store, dispatch } = fakeWindow();

    setTheme('day');

    expect(store.get('tsdnd.theme')).toBe('day');
    expect(getTheme()).toBe('day');
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it('defaults to night with no saved value and survives blocked storage', () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('blocked');
      },
    });

    expect(getTheme()).toBe('night');
    expect(() => setTheme('day')).not.toThrow();
  });

  it('initTheme applies the saved value', () => {
    const { store } = fakeWindow();
    store.set('tsdnd.theme', 'day');
    const dataset = (document.documentElement as unknown as { dataset: Record<string, string> })
      .dataset;

    expect(initTheme()).toBe('day');
    expect(dataset.theme).toBe('day');
  });
});
