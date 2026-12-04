import { describe, expect, it } from 'vitest';
import { createInput, shouldFireLocked } from './walkMode';

/** A plain EventTarget stands in for Window: only add/removeEventListener and dispatch are used. */
const makeTarget = (): EventTarget => new EventTarget();

const press = (target: EventTarget, type: 'keydown' | 'keyup', code: string, key = ''): void => {
  const event = new Event(type) as Event & { code: string; key: string };
  event.code = code;
  event.key = key;
  target.dispatchEvent(event);
};

describe('createInput', () => {
  it('KeyW walks forward (-z)', () => {
    const target = makeTarget();
    const input = createInput(target as unknown as Window);
    press(target, 'keydown', 'KeyW');
    expect(input.read().dir).toEqual({ x: 0, z: -1 });
  });

  it('KeyW + KeyD gives an un-normalised diagonal', () => {
    const target = makeTarget();
    const input = createInput(target as unknown as Window);
    press(target, 'keydown', 'KeyW');
    press(target, 'keydown', 'KeyD');
    expect(input.read().dir).toEqual({ x: 1, z: -1 });
  });

  it('arrow keys move too', () => {
    const target = makeTarget();
    const input = createInput(target as unknown as Window);
    press(target, 'keydown', 'ArrowLeft');
    press(target, 'keydown', 'ArrowDown');
    expect(input.read().dir).toEqual({ x: -1, z: 1 });
  });

  it('ShiftLeft and ShiftRight run', () => {
    const target = makeTarget();
    const input = createInput(target as unknown as Window);
    press(target, 'keydown', 'ShiftLeft');
    expect(input.read().running).toBe(true);
    press(target, 'keyup', 'ShiftLeft');
    expect(input.read().running).toBe(false);
    press(target, 'keydown', 'ShiftRight');
    expect(input.read().running).toBe(true);
  });

  it('keyup clears a held key', () => {
    const target = makeTarget();
    const input = createInput(target as unknown as Window);
    press(target, 'keydown', 'KeyW');
    expect(input.read().dir.z).toBe(-1);
    press(target, 'keyup', 'KeyW');
    expect(input.read().dir.z).toBe(0);
  });

  it('clear() resets every key', () => {
    const target = makeTarget();
    const input = createInput(target as unknown as Window);
    press(target, 'keydown', 'KeyA');
    press(target, 'keydown', 'ShiftLeft');
    input.clear();
    expect(input.read()).toEqual({ dir: { x: 0, z: 0 }, running: false, interact: false });
  });

  it('blur on the window resets every key', () => {
    const target = makeTarget();
    const input = createInput(target as unknown as Window);
    press(target, 'keydown', 'KeyD');
    press(target, 'keydown', 'ShiftLeft');
    target.dispatchEvent(new Event('blur'));
    expect(input.read()).toEqual({ dir: { x: 0, z: 0 }, running: false, interact: false });
  });

  it('uses code, so a Cyrillic key still moves', () => {
    const target = makeTarget();
    const input = createInput(target as unknown as Window);
    press(target, 'keydown', 'KeyW', 'ц');
    expect(input.read().dir.z).toBe(-1);
  });

  it('KeyE sets interact for one read only', () => {
    const target = makeTarget();
    const input = createInput(target as unknown as Window);
    press(target, 'keydown', 'KeyE');
    expect(input.read().interact).toBe(true);
    expect(input.read().interact).toBe(false);
  });

  it('Space also sets interact for one read only', () => {
    const target = makeTarget();
    const input = createInput(target as unknown as Window);
    press(target, 'keydown', 'Space');
    expect(input.read().interact).toBe(true);
    expect(input.read().interact).toBe(false);
  });
});

describe('shouldFireLocked', () => {
  it('fires only on the transition into a blocked approach', () => {
    expect(shouldFireLocked(false, true)).toBe(true);
    expect(shouldFireLocked(true, true)).toBe(false);
    expect(shouldFireLocked(false, false)).toBe(false);
    expect(shouldFireLocked(true, false)).toBe(false);
  });
});
