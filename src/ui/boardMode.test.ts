import { describe, expect, it } from 'vitest';
import { dirForKey, swipeDir } from './boardMode';

describe('dirForKey', () => {
  it('maps the arrow keys', () => {
    expect(dirForKey('ArrowUp')).toBe('up');
    expect(dirForKey('ArrowDown')).toBe('down');
    expect(dirForKey('ArrowLeft')).toBe('left');
    expect(dirForKey('ArrowRight')).toBe('right');
  });

  it('maps WASD', () => {
    expect(dirForKey('KeyW')).toBe('up');
    expect(dirForKey('KeyS')).toBe('down');
    expect(dirForKey('KeyA')).toBe('left');
    expect(dirForKey('KeyD')).toBe('right');
  });

  it('returns null for other keys', () => {
    expect(dirForKey('KeyZ')).toBeNull();
    expect(dirForKey('Space')).toBeNull();
  });
});

describe('swipeDir', () => {
  it('reads a right swipe', () => {
    expect(swipeDir(40, 5)).toBe('right');
  });

  it('reads an up swipe', () => {
    expect(swipeDir(3, -40)).toBe('up');
  });

  it('ignores a small movement', () => {
    expect(swipeDir(10, -12)).toBeNull();
  });

  it('uses the larger axis', () => {
    expect(swipeDir(60, 30)).toBe('right');
    expect(swipeDir(-20, 55)).toBe('down');
    expect(swipeDir(-20, -55)).toBe('up');
    expect(swipeDir(-55, 20)).toBe('left');
  });
});
