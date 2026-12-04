import type { GameState } from '../core/game';
import type { HeroLook } from '../core/hero';
import type { HeroClass, RoomId } from '../core/types';
import { t } from '../i18n';
import type { Castle } from '../render/castle';
import type { Stage } from '../render/stage';
import { boundsFor, doorCrossed, nearestPoint, REACH, rotateDir, searchPoints, stepHero, type Vec2 } from '../render/walkLogic';
import { el } from './dom';
import { createTouchControls, TOUCH_EVENT, touchControlsOn, type TouchControls } from './touchControls';

export interface KeyState {
  dir: Vec2;
  running: boolean;
  interact: boolean;
}

const LEFT = ['KeyA', 'ArrowLeft'];
const RIGHT = ['KeyD', 'ArrowRight'];
const FORWARD = ['KeyW', 'ArrowUp'];
const BACK = ['KeyS', 'ArrowDown'];
const RUN = ['ShiftLeft', 'ShiftRight'];
const INTERACT = ['KeyE', 'Space'];

/** Keyboard state for the walk loop. Uses event.code so Kazakh and Russian layouts work. */
export function createInput(target: Window): { read(): KeyState; clear(): void; dispose(): void } {
  const down = new Set<string>();
  let interact = false;

  const onKeyDown = (e: KeyboardEvent): void => {
    down.add(e.code);
    if (INTERACT.includes(e.code)) interact = true;
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    down.delete(e.code);
  };
  const reset = (): void => {
    down.clear();
    interact = false;
  };

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('blur', reset);

  return {
    read() {
      const x = Number(RIGHT.some((k) => down.has(k))) - Number(LEFT.some((k) => down.has(k)));
      const z = Number(BACK.some((k) => down.has(k))) - Number(FORWARD.some((k) => down.has(k)));
      const state = { dir: { x, z }, running: RUN.some((k) => down.has(k)), interact };
      interact = false;
      return state;
    },
    clear: reset,
    dispose() {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      target.removeEventListener('blur', reset);
    },
  };
}

export interface WalkCallbacks {
  onSearch(): void; // game.ts roll()
  onDoor(leftIndex: number): void; // game.ts next(); leftIndex is the chamber just left
  isBlocked(): boolean; // true while busy, a panel is open, lens open
  canCross?(index: number): boolean; // false while the chamber's exit door is locked
  onLocked?(index: number): void; // fires once per approach to a locked door
}

/** A locked door reports once per approach: true only on the transition into the blocked state. */
export function shouldFireLocked(wasLocked: boolean, nowLocked: boolean): boolean {
  return nowLocked && !wasLocked;
}

export interface WalkMode {
  start(route: RoomId[], hero: { cls: HeroClass; look: HeroLook }): void;
  stop(): void;
  refresh(): void; // after a search or decision: update cracks and markers from the state
}

export const isWalkEnabled = (): boolean => {
  try {
    return localStorage.getItem('tsdnd.walk') !== '0';
  } catch {
    return true;
  }
};

export const setWalkEnabled = (on: boolean): void => {
  try {
    localStorage.setItem('tsdnd.walk', on ? '1' : '0');
  } catch {
    // not remembered
  }
};

/**
 * Drives the hero through the castle: reads keys, steps along the walkable
 * bounds, moves the chase camera and turns doorway crossings into game actions.
 */
export function createWalkMode(
  root: HTMLElement,
  stage: Stage,
  castle: Castle,
  getState: () => GameState,
  cb: WalkCallbacks,
): WalkMode {
  const input = createInput(window);
  let touch: TouchControls | null = null;
  /** The player switched touch controls in Settings while walking: show or hide them at once. */
  const syncTouch = (): void => {
    if (!on) return;
    if (touchControlsOn() && !touch) touch = createTouchControls(root);
    else if (!touchControlsOn() && touch) {
      touch.dispose();
      touch = null;
    }
  };
  let on = false;
  let route: RoomId[] = [];
  let index = -1;
  let pos: Vec2 = { x: 0, z: 5 };
  let heading = 0;
  let prompt: HTMLElement | null = null;
  let promptMode: 'search' | 'locked' | null = null;
  let lockedNear = false;
  let hint: HTMLElement | null = null;
  let hintTimer = 0;

  const clearHint = (): void => {
    window.clearTimeout(hintTimer);
    hint?.remove();
    hint = null;
  };

  /** A short toast, same look as the HUD one, without reaching into the HUD. */
  const flash = (text: string): void => {
    const n = el('div', 'toast', text);
    root.appendChild(n);
    window.setTimeout(() => n.remove(), 2400);
  };

  const setPrompt = (mode: 'search' | 'locked' | null): void => {
    if (!prompt) return;
    if (mode === promptMode) return;
    promptMode = mode;
    prompt.style.display = mode ? '' : 'none';
    if (!mode) return;
    prompt.replaceChildren();
    if (mode === 'search') prompt.append(el('span', 'key', 'E'), el('span', '', t('walk.search')));
    else prompt.appendChild(el('span', '', t('task.locked')));
  };

  function refresh(): void {
    if (!on) return;
    const d = getState().dungeon;
    const room = route[index];
    if (!d || !room) return;
    const mine = d.spots.filter((s) => s.room === room);
    castle.setSpots(
      index,
      mine.filter((s) => s.found).map((s) => ({ decision: s.decision })),
      mine.filter((s) => !s.found).length,
    );
  }

  stage.onFrame((_t, dt) => {
    if (!on) return;
    if (cb.isBlocked()) {
      // a key held while a panel opens must not keep the hero walking
      input.clear();
      touch?.read(); // drop a stale stick position or E tap
      setPrompt(null);
      return;
    }

    const k = input.read();
    if (touch) {
      const tc = touch.read();
      if (tc.dir.x !== 0 || tc.dir.z !== 0) k.dir = tc.dir;
      if (tc.interact) k.interact = true;
    }
    const b = boundsFor(index);
    // keys are relative to the camera, which the player can orbit with the mouse
    const dir = rotateDir(k.dir, castle.yaw);
    const next = stepHero(pos, dir, k.running, dt, b);
    const moving = next.x !== pos.x || next.z !== pos.z;
    if (k.dir.x !== 0 || k.dir.z !== 0) heading = Math.atan2(-dir.x, -dir.z);
    const locked = index >= 0 && cb.canCross?.(index) === false;

    if (doorCrossed(pos, next, b)) {
      if (index === -1) {
        pos = next;
        index = 0;
        lockedNear = false;
        flash(t('walk.gate'));
        castle.closeBehind(0);
        refresh();
      } else if (locked) {
        // hold the hero in front of the door; report the lock once per approach
        pos = { x: next.x, z: pos.z };
        if (shouldFireLocked(lockedNear, locked)) cb.onLocked?.(index);
        lockedNear = true;
      } else {
        pos = next;
        lockedNear = false;
        cb.onDoor(index);
        if (on) {
          index += 1;
          castle.closeBehind(index);
          refresh();
        }
      }
    } else {
      pos = next;
      // a fresh press at the door counts as a new approach, so Escape can be retried
      if ((k.dir.x === 0 && k.dir.z === 0) || pos.z > b.doorZ + 0.6) lockedNear = false;
    }
    castle.moveHero(pos, heading, moving);
    if (!on) return;

    const d = getState().dungeon;
    let near = -1;
    if (d && index >= 0) {
      const room = route[index];
      const unfound = d.spots.filter((s) => s.room === room && !s.found).length;
      if (unfound > 0) near = nearestPoint(pos, searchPoints(index, unfound), REACH);
    }
    setPrompt(locked && lockedNear ? 'locked' : near >= 0 ? 'search' : null);
    if (k.interact && near >= 0) cb.onSearch();
  });

  return {
    start(nextRoute, hero) {
      input.clear();
      route = nextRoute;
      index = -1;
      pos = { x: 0, z: 5 };
      heading = 0;
      on = true;
      prompt?.remove();
      prompt = el('div', 'walk-prompt');
      prompt.append(el('span', 'key', 'E'), el('span', '', t('walk.search')));
      prompt.style.display = 'none';
      promptMode = null;
      lockedNear = false;
      root.appendChild(prompt);
      touch = touchControlsOn() ? createTouchControls(root) : null;
      window.addEventListener(TOUCH_EVENT, syncTouch);
      clearHint();
      hint = el('div', 'walk-hint', t(touch ? 'walk.hintTouch' : 'walk.hint'));
      root.appendChild(hint);
      hintTimer = window.setTimeout(clearHint, 6000);
      castle.show(route, hero);
      castle.moveHero(pos, heading, false);
    },
    stop() {
      if (!on) return;
      on = false;
      input.clear();
      window.removeEventListener(TOUCH_EVENT, syncTouch);
      touch?.dispose();
      touch = null;
      clearHint();
      prompt?.remove();
      prompt = null;
      promptMode = null;
      lockedNear = false;
      castle.hide();
    },
    refresh,
  };
}
