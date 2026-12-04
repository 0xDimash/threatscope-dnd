/**
 * The rounded-voxel look switch. Stored like the mute switch (localStorage, in-memory fallback),
 * off by default so the game keeps its original square voxels.
 */

const KEY = 'tsdnd.rounded';

export function parseRounded(v: unknown): boolean {
  return v === '1';
}

let rounded = false;
let loaded = false;

export function getRoundedVoxels(): boolean {
  if (!loaded) {
    loaded = true;
    try {
      if (typeof localStorage !== 'undefined') rounded = parseRounded(localStorage.getItem(KEY));
    } catch {
      // keep the default
    }
  }
  return rounded;
}

export function setRoundedVoxels(on: boolean): void {
  rounded = on;
  loaded = true;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    // keep in-memory value
  }
}
