import { el } from './dom';

/**
 * The portal between screens. `portalIn()` swells a swirling disc from the middle until it covers
 * everything; the caller changes the screen behind it (and can play the dice on top of it), then
 * calls `open()` and the disc shrinks away to reveal the new screen.
 */
const reduced = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export const PORTAL_IN_MS = 650;
export const PORTAL_OUT_MS = 750;

export interface Portal {
  /** Resolves when the screen is fully covered: change the scene now. */
  closed: Promise<void>;
  /** Shrinks the portal away and resolves when it is gone. */
  open(): Promise<void>;
}

export function portalIn(): Portal {
  const root = el('div', 'portal');
  const disc = el('div', 'portal-disc');
  const swirl = el('div', 'portal-swirl');
  const swirl2 = el('div', 'portal-swirl two');
  const core = el('div', 'portal-core');
  disc.append(swirl, swirl2, core);
  root.appendChild(disc);
  document.body.appendChild(root);

  const calm = reduced();
  if (calm) {
    root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, fill: 'forwards' });
    disc.style.transform = 'scale(1)';
  } else {
    disc.animate([{ transform: 'scale(0.02)' }, { transform: 'scale(1)' }], {
      duration: PORTAL_IN_MS,
      easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)',
      fill: 'forwards',
    });
    swirl.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(900deg)' }], {
      duration: 2600,
      easing: 'linear',
      iterations: Infinity,
    });
    swirl2.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(-540deg)' }], {
      duration: 2600,
      easing: 'linear',
      iterations: Infinity,
    });
  }

  const closed = new Promise<void>((resolve) => window.setTimeout(resolve, calm ? 180 : PORTAL_IN_MS));

  return {
    closed,
    open() {
      return new Promise<void>((resolve) => {
        const done = (): void => {
          root.remove();
          resolve();
        };
        if (calm) {
          root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }).onfinish = done;
          return;
        }
        root.style.pointerEvents = 'none';
        disc.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.02)' }], {
          duration: PORTAL_OUT_MS,
          easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)',
          fill: 'forwards',
        }).onfinish = done;
      });
    },
  };
}

/** Close the portal, change the screen, open the portal. */
export async function throughPortal(change: () => void | Promise<void>): Promise<void> {
  const p = portalIn();
  await p.closed;
  try {
    await change();
  } finally {
    await p.open();
  }
}
