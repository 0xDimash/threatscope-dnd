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

const DEADZONE = 0.25;

/**
 * Walk-mode overlay for touch screens: a virtual stick on the left and an E
 * button on the right (above the HUD row). The stick gives the same
 * camera-relative dir the keyboard does; stepHero normalizes the magnitude.
 * Dragging the 3D view still orbits the camera, handled by the canvas itself.
 */
export function createTouchControls(root: HTMLElement): TouchControls {
  const wrap = el('div', 'touch-ui');
  const stick = el('div', 'tc-stick');
  const knob = el('div', 'tc-knob');
  stick.append(knob);
  const act = el('button', 'tc-act', 'E');
  act.type = 'button';
  act.setAttribute('aria-label', 'interact');
  wrap.append(stick, act);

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
