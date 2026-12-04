import { chunkKey, parseKey } from './gen';

/** Chunks within this many chunks of the hero (Chebyshev distance) are wanted: a 5 by 5 block. */
export const LOAD_RADIUS = 2;
/** Loaded chunks farther than this are dropped. Larger than LOAD_RADIUS so the edge does not thrash. */
export const KEEP_RADIUS = 3;
/** Chunk builds per frame, so crossing a border never causes one long frame. */
export const MAX_BUILDS_PER_FRAME = 2;

export interface ChunkPlan {
  load: Array<{ cx: number; cz: number }>;
  unload: string[];
}

/** What to build and what to drop for a hero standing in chunk (cx, cz). `load` is nearest first. */
export function chunkPlan(loaded: ReadonlySet<string>, cx: number, cz: number): ChunkPlan {
  const load: Array<{ cx: number; cz: number; d: number }> = [];
  for (let x = cx - LOAD_RADIUS; x <= cx + LOAD_RADIUS; x++) {
    for (let z = cz - LOAD_RADIUS; z <= cz + LOAD_RADIUS; z++) {
      if (loaded.has(chunkKey(x, z))) continue;
      load.push({ cx: x, cz: z, d: Math.hypot(x - cx, z - cz) });
    }
  }
  load.sort((a, b) => a.d - b.d);

  const unload: string[] = [];
  for (const key of loaded) {
    const c = parseKey(key);
    if (Math.max(Math.abs(c.cx - cx), Math.abs(c.cz - cz)) > KEEP_RADIUS) unload.push(key);
  }
  return { load: load.map(({ cx: x, cz: z }) => ({ cx: x, cz: z })), unload };
}
