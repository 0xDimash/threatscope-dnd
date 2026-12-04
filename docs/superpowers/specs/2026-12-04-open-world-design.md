# Open world with an AI NPC: design

Status: draft for approval, 2026-12-04. Nothing is built yet.
Deadline: stop-code about 14:00 on 2026-12-05 (see `docs/DESIGN.md`). Every step must leave the game shippable.

## 1. Intent

The jam theme is "Magic of AI in a fantasy world". Today walk mode is a fixed courtyard plus a straight corridor of chambers; at the edge of the courtyard the player sees empty void, and the contract is a menu screen. We want one continuous world the hero walks through. Missions live at places in it, and an AI-driven NPC hands them out. The world has no visible edge: it is generated around the hero as they walk, and only the nearby part exists at any time.

## 2. Goals

- The hero starts in a small village. An AI NPC there gives the mission (the contract: company, story, worry, 3 to 5 weak spots).
- Accepting places a dungeon gate in the wilderness, 40 to 60 units away in a seeded direction. A beacon and an on-screen compass arrow point to it.
- The wilderness is generated from a seed in chunks and streamed: chunks near the hero are loaded, far ones are unloaded. No void at any edge.
- Walking into the gate enters the existing dungeon (chambers, search points, boss). Only that one dungeon is built. When it ends, the hero comes out at the gate and can take the next mission.
- The NPC speaks through the existing AI safety net: schema check, 6 s timeout, offline fallback in en/kk/ru.
- The game stays fully playable offline and without a key.

## 3. Non-goals

- Hills, rivers or any terrain height (rejected: see approach B).
- Roaming enemies and extra AI roles (separate later project; the world must not block them).
- Free typed conversation with the NPC beyond the stretch goal in section 8.
- Saving the world between launches.
- Touching game rules in `src/core` beyond what the entry/exit flow needs.

## 4. Anti-goals (a failure even if it runs)

- A model answer that breaks a mission (invalid weak spots, banned content).
- The world stuttering because too many chunks or draw calls are alive.
- The dungeon or its tests regressing; the non-walking mode regressing.
- Real exploit steps or tool commands in any NPC line (existing content guard applies).

## 5. Approaches

A. **Chunked flat world with props (chosen).** Chunks about 12 by 12 units on a flat plane. A seeded hash gives each chunk a tint and props (trees, rocks, ruins, campfire). About 25 chunks stay loaded; each chunk is merged into a few instanced meshes; fog hides the pop-in. Hero height, camera and rig are unchanged; only the bounds clamp is replaced by simple prop collision.

B. **Chunked terrain with hills.** Better looking, but hero height, camera, collisions and gate placement all follow the terrain. About a day on its own. Rejected for the deadline; A leaves room for it later.

C. **One big hand-made map with edge fog.** Fastest, but not procedural and still has an edge. Rejected: it fails the request.

The user chose A on 2026-12-04.

## 6. Design

### 6.1 World generation (pure, no Three.js)
New `src/world/` module, testable in Vitest:
- `hash(seed, cx, cz)` and a small seeded RNG (mulberry32 style).
- `chunkContent(seed, cx, cz)` returns tint and a list of props `{ kind, x, z, rot, scale }`. Pure and deterministic: same input, same output.
- The village chunk (0,0) is fixed, not random. Gate chunk is chosen by `gatePlacement(seed, distance)` and gets the gate prop.
- Props carry a collision radius. `blockedBy(props, pos, radius)` is the collision test.
- `chunksAround(cx, cz, radius)` and `diff(prev, next)` give which chunks to load and unload.

### 6.2 Rendering and streaming
New `src/render/world.ts` (name may change if it clashes with the existing `World` in `rooms.ts`; for example `wilds.ts`):
- Builds one chunk as a small group: ground tile plus instanced prop meshes, using the voxel helpers in `voxel.ts`.
- A loader keeps a map of loaded chunks. Each frame, if the hero's chunk changed, it loads the new ring and disposes the old chunks (geometry and materials). Build at most one or two chunks per frame to avoid hitches.
- Load radius 2 (5 by 5). Must stay inside the camera far plane (60) and fog distance.
- Quality setting may reduce prop density.

### 6.3 Walk mode generalised
- `walkLogic.ts` gets a second movement mode: open ground (clamp only by prop collision, no door logic). The chamber/door logic stays for inside the dungeon.
- `walkMode.ts` and `castle.ts` get an "outside" state next to "inside the dungeon". Outside, the hero walks the world; entering the gate switches to the existing chamber flow with only that mission's route. Leaving returns outside.
- The current courtyard facade becomes the dungeon gate prop, or the gate prop leads into it.

### 6.4 NPC and missions
- The NPC is a voxel character built like the hero or other models in `models.ts`, standing in the village. Press E near it: a dialogue panel opens (same panel style as the contract screen).
- New AI role `npc` in `src/ai/roles.ts` with a zod schema: in-character greeting plus the contract fields from `ContractSchema` (so the mission is always valid), and a fallback in `src/ai/fallback.ts` that reuses `fallbackContract` with hand-written lines in en/kk/ru. New role also added to `electron/ai.ts` (persona and schema string) so the real model path works. `server/aiProxy.ts` passes roles through already.
- Accepting starts the game state exactly as the contract screen does now (`dispatch start` with `companyId` and `catalogIds`), then places the gate.
- Compass: a small HUD arrow and distance, plus a light beacon on the gate.
- After a mission ends, the end screen offers "back to the village"; the NPC can give a new contract.

### 6.5 Entry flow
Title, hero builder, then the village (the contract screen stops being the entry to the dungeon in walk mode). Quick Mission still works: it takes a ready-made mission from the NPC and places the gate as usual. With walk mode switched off in Settings, the old contract screen and room scene remain as they are.

## 7. Constraints

- Voxel scale is 0.1; the hero is about 1 unit tall. Chunk size and prop sizes follow that.
- Every user-visible string goes into `en.json`, `kk.json`, `ru.json` with identical keys; new Kazakh strings are listed in `src/i18n/kk.todo-review.md`.
- Fictional companies only; no real attack steps.
- No push, no PRs, no CI changes without asking. No attribution lines in commit messages.
- Teammate has uncommitted edits in `src/ui/walkMode.ts`, `src/i18n/*.json`, `src/styles/ui.css`, `index.html`, `vite.config.ts`, and an untracked `src/ui/touchControls.ts`. This work touches `walkMode.ts` and the i18n files, so it must wait for or coordinate with those edits and must not revert them.

## 8. Order of work and cut line

1. World generation module and tests (pure).
2. Chunk streaming and rendering, village and wilderness visible, walking with collision. Shippable here: a world to walk in.
3. Dungeon gate placement and entering and leaving the existing dungeon.
4. NPC with `npc` role, fallback, dialogue panel, compass.
5. Polish: fog and palette, density by quality, i18n review notes, screenshots, report update.

Cut line if time runs short: stop after step 3 with a hand-written NPC dialogue (fallback only), then add the AI role. Stretch only if everything above is done: the player types one question to the NPC and gets an in-character answer (reuses the oracle-like schema).

## 9. Left to the builder

- Exact chunk size, prop set and counts, palette and fog tuning.
- Collision shape details (circles are enough).
- Where the compass sits in the HUD.
- Names of the new files.
- Test depth: pure world code must be tested; rendering is checked by screenshots.

## 10. Calls made without the user (to check)

- Gate distance 40 to 60 units, seeded direction.
- Chunk size about 12 and radius 2.
- The NPC is an AI briefing plus Accept in v1, not free chat (free chat is the stretch).
- Missions repeat from the village; the seed is random per run.
- Cut line after step 3.
