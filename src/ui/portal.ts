import { el } from './dom';

/**
 * The portal between screens, as a camera move. `portalIn()` blooms a soft glow out of the middle
 * of the scene while the camera pushes in; the glow settles into one calm colour that covers the
 * screen. The caller changes the screen behind it (and can roll the dice on top). `open()` fades the
 * colour away while the camera eases back out onto the new scene, as if it came through the portal.
 */
const reduced = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export const PORTAL_IN_MS = 1000;
export const PORTAL_OUT_MS = 1100;

const SOFT = 'cubic-bezier(0.45, 0, 0.25, 1)';

export interface Portal {
  /** Resolves when the screen is fully covered: change the scene now. */
  closed: Promise<void>;
  /** Fades the portal away and resolves when it is gone. */
  open(): Promise<void>;
}

export interface Origin {
  x: number;
  y: number;
}

/** `from`: where on the screen the glow comes out (the portal in the scene). Default: the middle. */
export function portalIn(from?: Origin | null): Portal {
  const root = el('div', 'portal');
  const veil = el('div', 'portal-veil');
  const bloom = el('div', 'portal-bloom');
  const ox = from?.x ?? window.innerWidth / 2;
  const oy = from?.y ?? window.innerHeight / 2;
  root.style.setProperty('--px', `${ox}px`);
  root.style.setProperty('--py', `${oy}px`);
  root.append(veil, bloom);
  document.body.appendChild(root);

  const camera = document.getElementById('game'); // the 3D view: the camera dolly is a zoom of it
  if (camera) camera.style.transformOrigin = `${ox}px ${oy}px`; // the camera pushes toward the portal
  const calm = reduced();

  if (calm) {
    root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'forwards' });
  } else {
    bloom.animate(
      [
        { transform: 'scale(0.05)', opacity: 0 },
        { transform: 'scale(1.1)', opacity: 1, offset: 0.7 },
        { transform: 'scale(1.6)', opacity: 1 },
      ],
      { duration: PORTAL_IN_MS, easing: SOFT, fill: 'forwards' },
    );
    veil.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], {
      duration: PORTAL_IN_MS,
      easing: SOFT,
      fill: 'forwards',
    });
    camera?.animate(
      [
        { transform: 'scale(1)', filter: 'blur(0px)' },
        { transform: 'scale(1.35)', filter: 'blur(5px)' },
      ],
      { duration: PORTAL_IN_MS, easing: SOFT, fill: 'forwards' },
    );
  }

  const closed = new Promise<void>((resolve) => window.setTimeout(resolve, calm ? 200 : PORTAL_IN_MS));

  return {
    closed,
    open() {
      return new Promise<void>((resolve) => {
        root.style.pointerEvents = 'none';
        const done = (): void => {
          root.remove();
          camera?.getAnimations().forEach((a) => a.cancel());
          if (camera) camera.style.transformOrigin = '';
          resolve();
        };
        if (calm) {
          root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).onfinish = done;
          return;
        }
        // the camera comes out the other side and settles on the scene
        camera?.getAnimations().forEach((a) => a.cancel());
        camera?.animate(
          [
            { transform: 'scale(1.45) rotate(-1.5deg)', filter: 'blur(6px)' },
            { transform: 'scale(1) rotate(0deg)', filter: 'blur(0px)' },
          ],
          { duration: PORTAL_OUT_MS + 200, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
        );
        bloom.animate([{ opacity: 1 }, { opacity: 0 }], { duration: PORTAL_OUT_MS * 0.7, easing: SOFT, fill: 'forwards' });
        veil.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: PORTAL_OUT_MS,
          delay: 100,
          easing: SOFT,
          fill: 'forwards',
        }).onfinish = done;
      });
    },
  };
}

/** Close the portal, change the screen, open the portal. */
export async function throughPortal(change: () => void | Promise<void>, from?: Origin | null): Promise<void> {
  const p = portalIn(from);
  await p.closed;
  try {
    await change();
  } finally {
    await p.open();
  }
}
