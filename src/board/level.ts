/**
 * Game level. Normal is the rhythm board; Easy drops the rhythm: the hero walks one square per press,
 * with no beat to hit, no alarm and no patrols. Stored like the other switches (localStorage, in-memory fallback).
 */

export type Level = 'normal' | 'easy';

const KEY = 'tsdnd.level';

export function parseLevel(v: unknown): Level {
  return v === 'easy' ? 'easy' : 'normal';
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

const SYNC_KEY = 'tsdnd.syncRhythm';
let sync = false;
let syncLoaded = false;

/** Hard level only: the beat follows the player's own rhythm instead of the music's. Off by default. */
export function getSyncRhythm(): boolean {
  if (!syncLoaded) {
    syncLoaded = true;
    try {
      if (typeof localStorage !== 'undefined') sync = localStorage.getItem(SYNC_KEY) === '1';
    } catch {
      // keep the default
    }
  }
  return sync;
}

export function setSyncRhythm(on: boolean): void {
  sync = on;
  syncLoaded = true;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(SYNC_KEY, on ? '1' : '0');
  } catch {
    // keep in-memory value
  }
}
