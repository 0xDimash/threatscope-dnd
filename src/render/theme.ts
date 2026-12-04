/** Night (default) and day themes for the UI and the 3D scene. */
export type Theme = 'night' | 'day';

const STORAGE_KEY = 'tsdnd.theme';

export function parseTheme(value: unknown): Theme {
  return value === 'day' ? 'day' : 'night';
}

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function getTheme(): Theme {
  try {
    return parseTheme(storage()?.getItem(STORAGE_KEY));
  } catch {
    return 'night';
  }
}

/** Sets the CSS theme attribute; the stage listens for the event and repaints the scene. */
export function applyTheme(theme: Theme): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme;
  }
}

export function setTheme(theme: Theme): void {
  try {
    storage()?.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage can be blocked; the in-memory theme still applies for this session.
  }

  applyTheme(theme);

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent<Theme>('theme-changed', { detail: theme }));
  }
}

/** Reads the saved theme and paints the document before the first frame. */
export function initTheme(): Theme {
  const theme = getTheme();
  applyTheme(theme);
  return theme;
}
