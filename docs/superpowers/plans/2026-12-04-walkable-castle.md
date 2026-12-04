# Walkable Castle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the player walk the hero (camera behind) from a courtyard through the four castle rooms, searching with E and passing doorways, instead of pressing Roll and Next room.

**Architecture:** Pure walking maths in `src/render/walkLogic.ts` (tested). A new `src/render/castle.ts` builds the courtyard, doorway chambers and chase camera from the existing room builders. A new `src/ui/walkMode.ts` reads the keyboard and calls the same `search` and `next` flows that `src/ui/game.ts` already runs for the buttons. `src/core` is not touched. A Settings toggle keeps the classic buttons.

**Tech Stack:** TypeScript, Three.js 0.187, Vite, Vitest.

**Spec:** docs/superpowers/specs/2026-12-04-walkable-castle-design.md

## Global Constraints

- `src/core/`, `src/ai/`, `electron/`, `src/content/` are Dimash's: do not edit. Walking only calls `dispatch` actions `search` and `next` through the existing `roll()` and `next()` in `src/ui/game.ts`.
- Three languages (`en`, `kk`, `ru`) with identical i18n keys; plain words in the UI.
- All art is built from cubes in code. No new files in `src/assets/`, no new dependencies.
- Keyboard uses `event.code` (`KeyW`, `KeyA`, `KeyS`, `KeyD`, `ArrowUp`, `ArrowLeft`, `ArrowDown`, `ArrowRight`, `ShiftLeft`, `ShiftRight`, `KeyE`, `Space`), never `event.key`, so Kazakh and Russian layouts work.
- Before each commit that ends a task: `npm run typecheck && npm test && npm run build` pass.
- Commit messages `type(scope): summary`, no attribution lines. Branch `feat/walkable-castle`; do not push without asking.
- Low quality must keep at least 30 fps at 1280x720 (no new post passes, no extra lights beyond one point light per chamber group).
- The classic button mode must keep working unchanged when Walk mode is off.

## Review Focus

- A key held while a panel (dice, lesson, skills, settings, cipher) opens must not keep the hero walking after it closes. Pinned in Task 1 (`clear()` on input) and Task 4.
- Diagonal movement must not be faster than straight movement. Pinned in Task 1.
- A huge frame time (tab was in the background, dt of 2 s) must not teleport the hero through a wall. Pinned in Task 1 (dt clamp).
- Window blur with a key down must stop the hero. Pinned in Task 4.
- Walking back through a passed doorway is impossible and a doorway triggers `next` exactly once. Pinned in Task 1 and Task 4.
- Pressing E away from any search point, or while busy, does nothing. Pinned in Task 1 and Task 4.
- Quick Mission (no vault) still lines up with the core's room order. Pinned in Task 4.

## File Structure

- Create `src/render/walkLogic.ts`, `src/render/walkLogic.test.ts`: constants, bounds, stepping, door crossing, nearest point.
- Create `src/render/castle.ts`: scene for walk mode (courtyard, chambers, portcullis, points, cracks, hero, camera).
- Modify `src/render/rooms.ts`: export `buildRoom(room, opts)` with a doorway option.
- Create `src/ui/walkMode.ts`, `src/ui/walkMode.test.ts`: keyboard input, prompt bubble, loop, callbacks.
- Modify `src/ui/game.ts`, `src/ui/hud.ts`, `src/ui/settings.ts`, `src/styles/ui.css`, `src/i18n/{en,kk,ru}.json`, `src/i18n/kk.todo-review.md`.

---

### Task 1: Walking maths

**Files:**
- Create: `src/render/walkLogic.ts`
- Test: `src/render/walkLogic.test.ts`

**Interfaces:**
- Produces:
  - `interface Vec2 { x: number; z: number }`, `interface Bounds { minX: number; maxX: number; minZ: number; maxZ: number; doorZ: number }`
  - constants `ROOM_HALF_D = 1.5`, `CHAMBER_STEP = 3.1`, `HALF_W = 1.8`, `DOOR_HALF = 0.35`, `WALK_SPEED = 1.6`, `RUN_SPEED = 2.8`, `REACH = 0.6`, `MAX_DT = 0.05`
  - `chamberZ(index: number): number` (centre z of chamber `index`; chamber 0 is at 0, each next one `CHAMBER_STEP` further toward -z)
  - `boundsFor(index: number): Bounds` (`index` -1 is the courtyard, where `doorZ` is the gate line `ROOM_HALF_D`; for a chamber `doorZ = chamberZ(index) - ROOM_HALF_D`; `minZ` is `doorZ - 0.6`, `maxZ` is `chamberZ(index) + ROOM_HALF_D - 0.1` for a chamber and `6.5` for the courtyard; `minX/maxX` are ±`HALF_W` in a chamber and ±3.5 in the courtyard)
  - `stepHero(pos: Vec2, dir: Vec2, running: boolean, dt: number, b: Bounds): Vec2`
  - `doorCrossed(prev: Vec2, next: Vec2, b: Bounds): boolean`
  - `searchPoints(index: number, count: number): Vec2[]` (`count` points spread on x at z = `chamberZ(index) - ROOM_HALF_D + 0.5`)
  - `nearestPoint(pos: Vec2, points: Vec2[], reach: number): number` (index, or -1)

- [ ] **Step 1: Write failing tests** in `walkLogic.test.ts`: `chamberZ(0) === 0` and `chamberZ(2) === -6.2`; `stepHero` straight forward for 1 s at dt 0.05 steps moves about `WALK_SPEED` and running moves about `RUN_SPEED`; diagonal `{x:1,z:-1}` moves exactly the same distance as `{x:0,z:-1}` (assert `Math.hypot` equal within 1e-6); `stepHero` with `dt = 2` moves no more than `MAX_DT * RUN_SPEED`; position never leaves `[minX,maxX]` or `[minZ,maxZ]`; inside the wall zone (`z < doorZ + 0.15`) `|x|` is clamped to `DOOR_HALF` (a hero at x 1.0 pushing toward -z stops at `doorZ + 0.15`); `doorCrossed` is true for prev z above and next z below `doorZ` with `|x| <= DOOR_HALF`, false when moving the other way and false when `|x| > DOOR_HALF`; `nearestPoint` returns -1 when all points are farther than `REACH` and the closest index otherwise.
- [ ] **Step 2:** Run `npx vitest run src/render/walkLogic.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement the signatures above. `stepHero` normalises `dir` (zero vector returns `pos`), clamps `dt` to `MAX_DT`, then clamps x, z and the wall-zone rule.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(render): walking maths`.

---

### Task 2: Doorway chambers

**Files:**
- Modify: `src/render/rooms.ts` (`backWall`, `buildRoom`)
- Test: `src/render/rooms.test.ts`

**Interfaces:**
- Consumes: `DOOR_HALF` from `walkLogic.ts`.
- Produces: `export function buildRoom(room: RoomId, opts?: { walk?: boolean }): THREE.Group`; with `walk: true` the back wall has a doorway gap `2 * DOOR_HALF` wide (7 voxels, columns 16 to 22 of the 40-wide wall, rows 0 to 14), and the props that sit on the centre line (the gate arch in `reception`, the door in `vault`, the middle pylon in `network`) are left out. Banners, torches, desk, racks, chests, coins and side pylons stay. Existing callers keep the current look when `opts` is omitted.
- Also export `export function wallRow(y: number, doorway: boolean): string` (one wall row string of length 40; `.` in the doorway columns when `doorway` and `y < 15`), used by `backWall`.

- [ ] **Step 1: Write failing tests** in `rooms.test.ts`: `wallRow(0, true)` has length 40 and exactly 7 `.` characters at columns 16-22; `wallRow(20, true)` has no `.` in those columns; `wallRow(0, false)` has no `.` characters; `buildRoom('vault', { walk: true })` returns a group with fewer children than `buildRoom('vault')`.
- [ ] **Step 2:** Run `npx vitest run src/render/rooms.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Extract `wallRow` from the loop in `backWall`, add the `doorway` parameter, and add the `opts` handling in `buildRoom`. Export `buildRoom`. Keep `createWorld` working by calling `buildRoom(room)`.
- [ ] **Step 4:** Run tests. Expected: PASS. Run `npm run typecheck`.
- [ ] **Step 5:** Commit `feat(render): doorway chambers for walk mode`.

---

### Task 3: Castle scene

**Files:**
- Create: `src/render/castle.ts`
- Modify: `src/main.ts` (add a `#walk` debug route that calls `createCastle(stage)` and shows the courtyard, for visual checking only)

**Interfaces:**
- Consumes: `buildRoom`, `chamberZ`, `ROOM_HALF_D`, `HERO_MODELS`, `buildModel`, `applyLook`, `SpotView`, `Stage`.
- Produces:
  ```ts
  export interface Castle {
    show(route: RoomId[], hero: { cls: HeroClass; look: HeroLook }): void; // builds chambers 0..n-1, hero in courtyard at {x:0, z:5}
    hide(): void;
    moveHero(pos: Vec2, heading: number, walking: boolean): void; // heading in radians, 0 = facing -z
    setSpots(index: number, found: SpotView[], unfound: number): void; // cracks for found spots, glowing search markers for unfound ones
    closeBehind(index: number): void; // lowers a portcullis at chamber index's front line
    readonly active: boolean;
  }
  export function createCastle(stage: Stage): Castle;
  ```
- The camera sits 1.5 behind the hero (heading direction) and 1.1 above, looks at hero position plus 0.9 up, smoothed with `lerp` factor `1 - Math.exp(-8 * dt)`; on narrow windows (`aspect < 1`) it pulls back by `1 / aspect` capped at 2x. The courtyard is a stone ground 7 wide and 5 deep in front of chamber 0 with a brick facade left and right of the gate opening (opening width `2 * DOOR_HALF + 0.3`, top arch), two torches and a banner; fog stays as set by the stage. Search markers use the existing `crackMaterial()` look in amber and sit at `searchPoints(index, unfound)`; found cracks use the existing `crackMaterial()` plane at the same x on the back wall (red when sold, hidden when reported, like `setCracks` in `rooms.ts`). `show` hides nothing else; callers call `world.hideAll()` first.

- [ ] **Step 1:** Implement `createCastle`. Chambers are built once per `show` (dispose the previous ones) at `z = chamberZ(i)`.
- [ ] **Step 2:** Verify visually: `npm run dev:web`, open `#walk`, screenshot at 1280x720. Expected: courtyard in front, gate opening, chamber 0 visible through it, camera behind the hero; no console errors.
- [ ] **Step 3:** Run `npm run typecheck && npm test && npm run build`. Expected: pass.
- [ ] **Step 4:** Commit `feat(render): castle scene with courtyard and chase camera`.

---

### Task 4: Walk mode controller and game wiring

**Files:**
- Create: `src/ui/walkMode.ts`
- Test: `src/ui/walkMode.test.ts`
- Modify: `src/ui/game.ts`, `src/ui/hud.ts`, `src/ui/settings.ts`, `src/styles/ui.css`, `src/i18n/en.json`, `src/i18n/kk.json`, `src/i18n/ru.json`, `src/i18n/kk.todo-review.md`

**Interfaces:**
- Consumes: Task 1 and Task 3 interfaces; `startGame` internals `roll()`, `next()`, `busy`, `lensOpen`, `showRoomScene()`.
- Produces:
  ```ts
  export interface KeyState { dir: Vec2; running: boolean; interact: boolean }
  export function createInput(target: Window): { read(): KeyState; clear(): void; dispose(): void };
  export interface WalkCallbacks {
    onSearch(): void;            // game.ts roll()
    onDoor(leftIndex: number): void; // game.ts next(); leftIndex is the chamber just left
    isBlocked(): boolean;        // true while busy, a panel is open, lens open
  }
  export interface WalkMode {
    start(route: RoomId[], hero: { cls: HeroClass; look: HeroLook }): void;
    stop(): void;
    refresh(): void;             // after a search or decision: update cracks and markers from the state
  }
  export function createWalkMode(root: HTMLElement, stage: Stage, castle: Castle, getState: () => GameState, cb: WalkCallbacks): WalkMode;
  export const isWalkEnabled: () => boolean;     // localStorage 'tsdnd.walk' === '1'
  export const setWalkEnabled: (on: boolean) => void;
  ```
  `HudHandlers` gains nothing; `Hud` gains `setWalkMode(on: boolean): void` that hides the Roll and Next room buttons when true.

- [ ] **Step 1: Write failing tests** in `walkMode.test.ts` (jsdom or plain event targets, `new EventTarget()` cast as Window): `createInput` reading after `keydown` with `code: 'KeyW'` gives `dir.z === -1`; `KeyW` plus `KeyD` gives a non-normalised `{x:1, z:-1}` (stepHero normalises); `code: 'ShiftLeft'` sets `running`; `keyup` clears the key; `clear()` resets all keys; a `blur` event on the target resets all keys; letter keys with `key: 'ц'` and `code: 'KeyW'` still move (layout independent); `KeyE` and `Space` both set `interact` for one `read()` only (it is consumed by the read).
- [ ] **Step 2:** Run `npx vitest run src/ui/walkMode.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `createInput`. Then implement `createWalkMode`: a `stage.onFrame` callback that, when started and `!cb.isBlocked()`, reads input, calls `stepHero` with `boundsFor(index)`, moves the hero via `castle.moveHero`, and on `doorCrossed` either (courtyard, `index === -1`) sets `index = 0`, toasts the gate text and calls `castle.closeBehind(0)`, or calls `cb.onDoor(index)`, increments `index` and calls `castle.closeBehind(index)`. When blocked it calls `input.clear()` every frame so keys do not stick. Show a prompt bubble (DOM, class `walk-prompt`, an "E" key cap plus `t('walk.search')`) when `nearestPoint(...) >= 0` and unfound spots remain; on `interact` with a point in range call `cb.onSearch()`. Show `t('walk.hint')` for 6 seconds after `start`.
- [ ] **Step 4:** Wire `game.ts`: `walk` is created once beside `world`. After the contract, when `isWalkEnabled()`: dispatch `start` as today, call `world.hideAll()`, `hud.setWalkMode(true)`, `walk.start(route, state.hero)` where `route` is `ROOM_ORDER` filtered to drop `vault` when `quick`. `showRoomScene()` calls `walk.refresh()` instead of `world.showRoom` when walk is active. `toBoss()` calls `walk.stop()` first and keeps the existing static boss scene. `retry` and `toTitle` call `walk.stop()`. `isBlocked` returns `busy || lensOpen || settings !== null || any panel layer present in #ui other than the HUD` (check `ui.querySelector('.layer:not(.hud)')`).
- [ ] **Step 5:** Add the Settings row `Walk mode: On/Off` (key `settings.walk`, uses `settings.on`/`settings.off`) and the i18n keys `walk.search` ("Search"), `walk.hint` ("WASD to move, Shift to run, E to interact"), `walk.gate` ("Entering the dungeon") in all three languages; append the kk drafts to `kk.todo-review.md`.
- [ ] **Step 6:** Run `npm run typecheck && npm test && npm run build`. Expected: pass.
- [ ] **Step 7:** Verify in the browser with Walk mode on and Quick Mission: dispatch `KeyboardEvent('keydown', { code: 'KeyW' })` events to walk to the gate, into chamber 0, press `KeyE` at a marker, finish the dice, lesson and auction, walk through each doorway, reach the boss. Expected: the run finishes at the end screen; walking back through a passed doorway is impossible; opening Skills mid-walk stops the hero and he does not drift after closing. Also run once with Walk mode off. Expected: the classic buttons behave exactly as before.
- [ ] **Step 8:** Commit `feat(ui): walk mode with keyboard controls`.

---

### Task 5: Polish and default

**Files:**
- Modify: `src/render/castle.ts`, `src/ui/walkMode.ts`, `src/ui/settings.ts`, `docs/ASSETS.md` (only if anything reused), `docs/superpowers/specs/2026-12-04-walkable-castle-design.md` (status)

**Interfaces:**
- Consumes: Task 3 and Task 4.

- [ ] **Step 1:** Walking bob and tilt in `castle.moveHero` when `walking` is true (a sine on `y` of 0.03 and a small lean), idle breathing otherwise.
- [ ] **Step 2:** Hotkeys in `walkMode.ts`: `KeyK` opens Skills, `KeyL` opens the Lens (only when the hero has the skill), `Escape` opens Settings, each only when not blocked. They call the existing handlers passed in `WalkCallbacks` as optional `onSkills`, `onLens`, `onSettings`.
- [ ] **Step 3:** Oracle statue in the courtyard (cubes) that triggers the existing `say('start')` line the first time the hero comes within `REACH` of it. Skip this step if it takes more than 30 minutes.
- [ ] **Step 4:** Check fps in Low quality at 1280x720 and the treasure vault chamber in a non-quick run (chests and coins must not block the doorway). Expected: no blocked doorway; the chosen default is set in `isWalkEnabled` (`'tsdnd.walk'` missing means on only if Task 4's full playthrough passed, otherwise off).
- [ ] **Step 5:** Run `npm run typecheck && npm test && npm run build`. Expected: pass. Commit `feat(render): walk polish and hotkeys`.
