import { describe, expect, it } from 'vitest';
import { ROOM_ORDER } from '../core/types';
import { taskForRoom } from './tasks';

describe('taskForRoom', () => {
  it('maps each room to a different kind', () => {
    const kinds = ROOM_ORDER.map(taskForRoom);
    expect(new Set(kinds).size).toBe(ROOM_ORDER.length);
  });

  it('maps the rooms as designed', () => {
    expect(taskForRoom('reception')).toBe('phish');
    expect(taskForRoom('server')).toBe('timing');
    expect(taskForRoom('vault')).toBe('cipher');
    expect(taskForRoom('network')).toBe('sequence');
  });
});
