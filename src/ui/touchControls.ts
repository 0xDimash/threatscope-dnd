import { el } from './dom';
import type { Vec2 } from '../render/walkLogic';

export interface TouchState {
  dir: Vec2;
  interact: boolean;
}

export interface TouchControls {
  read(): TouchState;
  dispose(): void;
}

/** True on phones/tablets: coarse pointer without hover. Trackpads and mice stay false. */
export function isTouchDevice(): boolean {
  return window.matchMedia?.('(hover: none) and (pointer: coarse)').matches ?? false;
}

export type TouchMode = 'auto' | 'on' | 'off';
const MODE_KEY = 'tsdnd.touchControls';

/** The player's choice: follow the device, or force the on-screen stick on or off. */
export function getTouchMode(): TouchMode {
  try {
    const v = localStorage.getItem(MODE_KEY);
    return v === 'on' || v === 'off' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

export function setTouchMode(mode: TouchMode): void {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // not remembered
  }
  window.dispatchEvent(new Event(TOUCH_EVENT));
}

export type BoardMove = 'both' | 'swipe' | 'buttons';
const MOVE_KEY = 'tsdnd.boardMove';

/** How the hero moves on the board: swipe the view, tap the arrow buttons, or both. */
export function getBoardMove(): BoardMove {
  try {
    const v = localStorage.getItem(MOVE_KEY);
    return v === 'swipe' || v === 'buttons' ? v : 'both';
  } catch {
    return 'both';
  }
}

export function setBoardMove(mode: BoardMove): void {
  try {
    localStorage.setItem(MOVE_KEY, mode);
  } catch {
    // not remembered
  }
  window.dispatchEvent(new Event(TOUCH_EVENT));
}

export const boardSwipeOn = (): boolean => getBoardMove() !== 'buttons';
/** The arrow pad: needs touch controls on, and the player not choosing swipe only. */
export const boardPadOn = (): boolean => touchControlsOn() && getBoardMove() !== 'swipe';

export const TOUCH_EVENT = 'tsdnd:touchmode';

/** Whether to show the on-screen stick and E button right now. */
export function touchControlsOn(): boolean {
  const mode = getTouchMode();
  return mode === 'auto' ? isTouchDevice() : mode === 'on';
}

const DEADZONE = 0.25;
const SCALE_KEY = 'tsdnd.touchScale';

/** Button/stick size multiplier, 0.8–1.8, only meaningful on touch devices. */
export function getTouchScale(): number {
  try {
    const v = parseFloat(localStorage.getItem(SCALE_KEY) ?? '');
    return Number.isFinite(v) ? Math.min(1.8, Math.max(0.8, v)) : 1;
  } catch {
    return 1;
  }
}

/** Persist the scale and resize any touch overlay that is currently on screen. */
export function setTouchScale(n: number): void {
  const scale = Math.min(1.8, Math.max(0.8, n));
  try {
    localStorage.setItem(SCALE_KEY, String(scale));
  } catch {
    // not remembered
  }
  document
    .querySelectorAll<HTMLElement>('.touch-ui')
    .forEach((e) => (e.style.fontSize = `${scale}em`));
}

/**
 * Walk-mode overlay for touch screens: a virtual stick on the left and an E
 * button on the right (above the HUD row). The stick gives the same
 * camera-relative dir the keyboard does; stepHero normalizes the magnitude.
 * Dragging the 3D view still orbits the camera, handled by the canvas itself.
 */
export function createTouchControls(root: HTMLElement): TouchControls {
  const wrap = el('div', 'touch-ui');
  wrap.style.fontSize = `${getTouchScale()}em`;
  const stick = el('div', 'tc-stick');
  const knob = el('div', 'tc-knob');
  stick.append(knob);
  const act = el('button', 'tc-act', 'E');
  act.type = 'button';
  act.setAttribute('aria-label', 'interact');
  const pauseBtn = el('button', 'tc-act tc-pause', 'II');
  pauseBtn.type = 'button';
  pauseBtn.setAttribute('aria-label', 'pause');
  // same as pressing Esc: the game opens its pause menu
  pauseBtn.addEventListener('click', () =>
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' })),
  );
  wrap.append(stick, act, pauseBtn);

  const dir: Vec2 = { x: 0, z: 0 };
  let interact = false;
  let stickId = -1;

  const setKnob = (x: number, z: number): void => {
    knob.style.transform = `translate(calc(-50% + ${x * 45}%), calc(-50% + ${z * 45}%))`;
  };
  const move = (e: PointerEvent): void => {
    const r = stick.getBoundingClientRect();
    let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let z = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    dir.x = len < DEADZONE ? 0 : x;
    dir.z = len < DEADZONE ? 0 : z;
    setKnob(x, z);
  };
  const end = (e: PointerEvent): void => {
    if (e.pointerId !== stickId) return;
    stickId = -1;
    dir.x = 0;
    dir.z = 0;
    setKnob(0, 0);
  };

  stick.addEventListener('pointerdown', (e) => {
    stickId = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    move(e);
  });
  stick.addEventListener('pointermove', (e) => {
    if (e.pointerId === stickId) move(e);
  });
  stick.addEventListener('pointerup', end);
  stick.addEventListener('pointercancel', end);
  // pointerdown, not click: fires instantly and survives the stick stealing the finger
  act.addEventListener('pointerdown', () => {
    interact = true;
  });

  root.append(wrap);
  return {
    read() {
      const state = { dir: { ...dir }, interact };
      interact = false;
      return state;
    },
    dispose() {
      wrap.remove();
    },
  };
}
