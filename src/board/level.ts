/**
 * Game level. Normal is the rhythm board; Easy drops the rhythm: the hero walks one square per press,
 * with no beat to hit, no alarm and no patrols. Stored like the other switches (localStorage, in-memory fallback).
 */

/** `sync` is the rhythm board with a beat that follows the player's own rhythm. */
export type Level = 'normal' | 'easy' | 'sync';

const KEY = 'tsdnd.level';

export function parseLevel(v: unknown): Level {
  return v === 'easy' || v === 'sync' ? v : 'normal';
}

let level: Level = 'normal';
let loaded = false;

export function getLevel(): Level {
  if (!loaded) {
    loaded = true;
    try {
      if (typeof localStorage !== 'undefined') level = parseLevel(localStorage.getItem(KEY));
    } catch {
      // keep the default
    }
  }
  return level;
}

export function setLevel(next: Level): void {
  level = next;
  loaded = true;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, next);
  } catch {
    // keep in-memory value
  }
}
