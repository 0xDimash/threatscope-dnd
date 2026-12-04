/**
 * The loading screen. The markup and its styles live in index.html so it shows before any script runs;
 * this module moves its bar and status line and fades it out when the game is ready.
 */

/** Keep a progress value inside 0..1; anything that is not a number counts as 0. */
export function clampProgress(p: number): number {
  return Number.isFinite(p) ? Math.max(0, Math.min(1, p)) : 0;
}

/** Shortest time the screen stays up, so it never flashes by. */
export const MIN_SHOWN_MS = 700;

export interface Loading {
  progress(p: number, status?: string): void;
  done(): Promise<void>;
}

export function createLoading(doc: Document = document, now: () => number = () => performance.now()): Loading {
  const root = doc.getElementById('loading');
  const started = now();
  const bar = root?.querySelector<HTMLElement>('.ld-bar i') ?? null;
  const status = root?.querySelector<HTMLElement>('.ld-status') ?? null;

  return {
    progress(p, text) {
      if (bar) bar.style.width = `${Math.round(clampProgress(p) * 100)}%`;
      if (status && text !== undefined) status.textContent = text;
    },
    async done() {
      if (!root) return;
      if (bar) bar.style.width = '100%';
      const wait = MIN_SHOWN_MS - (now() - started);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      root.classList.add('done');
      await new Promise((r) => setTimeout(r, 500));
      root.remove();
    },
  };
}
