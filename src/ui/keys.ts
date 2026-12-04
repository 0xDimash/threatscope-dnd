/** Pure key helpers for the layer-level keyboard handler in dom.ts. */

/** Next index in a list, wrapping both ways. An empty list gives -1. */
export function cycleIndex(i: number, n: number, delta: number): number {
  if (n <= 0) return -1;
  return (((i + delta) % n) + n) % n;
}

/** The key label used on a button badge, or null when the key is not a hotkey. */
export function hotkeyOf(code: string): string | null {
  if (code === 'Enter' || code === 'Escape' || code === 'Space') return code;
  if (/^Digit[1-9]$/.test(code)) return code.slice(5);
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  return null;
}

/** -1 moves focus up/left, 1 down/right/Tab, 0 leaves it alone. */
export function focusDelta(code: string): number {
  if (code === 'ArrowUp' || code === 'ArrowLeft') return -1;
  if (code === 'ArrowDown' || code === 'ArrowRight' || code === 'Tab') return 1;
  return 0;
}
