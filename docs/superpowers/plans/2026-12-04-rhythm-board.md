# Rhythm Board Overworld Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the open-world overworld with a 9 by 9 voxel board where the hero hops one square per second to synthesized, reactive music; the AI NPC, mission, gate and dungeon flow are reused.

**Architecture:** Pure, seeded logic in `src/board/` (beat judging, board generation, rules, a game state machine) tested in Vitest. A Web Audio synth (`src/audio/music.ts`) supplies the beat clock and music. A Three.js view (`src/render/board.ts`) and a UI layer (`src/ui/boardMode.ts`) mirror the `wilds.ts` / `worldMode.ts` pattern; `game.ts` picks the overworld through one constant. The open-world code stays untouched.

**Tech Stack:** TypeScript, Vite, Vitest (node, no DOM), Three.js 0.187 (InstancedMesh voxels, VOXEL=0.1), Web Audio, i18n JSON (en/kk/ru).

**Spec:** `docs/superpowers/specs/2026-12-04-rhythm-board-design.md`. Branch `feat/rhythm-board` in worktree `/private/tmp/claude-501/s/597241555439/scratchpad/rb`. Test: `npx vitest run <file>`; suite `npm test`; types `npm run typecheck`; build `npm run build:web`.

## Global Constraints

- 120 BPM; hop every second beat, so one hop per second (`HOP = 1` s, `BEAT = 0.5` s). Board 9 by 9, tile about 1 unit, voxel 0.1.
- The beat clock is the Web Audio clock; never frame time. If audio is missing, suspended or muted, the game still runs on a `performance.now()` clock (silent).
- A miss is never an instant fail: d20 trap save plus alarm; 0 HP sends the hero back to start with full HP and alarm 0.
- The village (before a mission) is safe: no patrols, a miss costs nothing and triggers no save.
- Every user-visible string in `en.json`, `kk.json`, `ru.json` with identical keys; new Kazakh strings listed in `src/i18n/kk.todo-review.md`.
- Fictional companies only; no real exploit steps or tool commands in any text.
- No attribution lines in commits. Do not push, open PRs or merge. Do not touch the teammate's uncommitted files in the main checkout (`index.html`, `vite.config.ts`, `src/i18n/*.json`, `src/styles/ui.css`, `src/ui/walkMode.ts`, `src/ui/touchControls.ts`); this worktree is separate.
- The old open world (`src/world/*`, `wilds*.ts`, `worldMode.ts`) is not edited except where Task 8 names it.

## Review Focus

- Audio context suspended or unavailable: the beat clock must not freeze (Task 5 test `chooseClock`).
- Holding an arrow key must not spam hops: one hop per downbeat index (Task 1 test `ignores a second press in the same hop window`; Task 7 ignores `e.repeat`).
- Tab hidden or a long frame gap: patrols must not apply several hits at once (Task 4 test `a long gap moves patrols without a pile-up of hits`).
- Unsolvable boards: every seed must have marks and gate reachable from start (Task 2 test over 500 seeds).
- Input while a dialogue, skill tree or settings is open must not move the hero (Task 7 uses `isBlocked`; Task 8 test of the wiring is a play-through).
- Muted game stays playable and silent (Task 5 `chooseClock` plus Task 8 play-through).

---

### Task 1: Beat timing (pure)

**Files:**
- Create: `src/board/beat.ts`
- Test: `src/board/beat.test.ts`

**Interfaces:**
- Produces:
  - `export const BPM = 120; BEAT = 0.5; HOP = 1; PERFECT_WINDOW = 0.09; GOOD_WINDOW = 0.18;` (seconds)
  - `export type Judgement = 'perfect' | 'good' | 'miss'`
  - `export function hopIndexAt(t: number, t0: number): number` (floor of `(t - t0) / HOP`)
  - `export function phase(t: number, t0: number): number` (0 at a downbeat, rising to 1 just before the next)
  - `export function judge(press: number, t0: number): { judgement: Judgement; index: number; offset: number }` (nearest downbeat `t0 + index*HOP`; `offset` = press minus downbeat, negative = early)
  - `export function createHopGate(): { try(press: number, t0: number): { judgement: Judgement; index: number; offset: number } | null }` (returns `null` when the nearest downbeat index was already used by an earlier press)

- [ ] **Step 1: Write failing tests** in `beat.test.ts`: `judges a press on the downbeat as perfect` (`judge(10, 10)` → perfect, index 0, offset 0); `judges 0.12 s late as good` (`judge(10.12, 10)` → good, offset ≈ 0.12); `judges 0.3 s off as miss`; `picks the nearest downbeat when early` (`judge(10.95, 10)` → index 1, offset ≈ -0.05, perfect); `phase is 0 on a downbeat and 0.5 halfway` ; `hopIndexAt counts whole seconds from t0`; `createHopGate ignores a second press in the same hop window` (two presses near index 3: second returns `null`; a press near index 4 returns a result).
- [ ] **Step 2: Run** `npx vitest run src/board/beat.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** the signatures above in `src/board/beat.ts`. Windows are inclusive: `|offset| <= PERFECT_WINDOW` perfect, `<= GOOD_WINDOW` good, else miss.
- [ ] **Step 4: Run** the same command. Expected: all PASS.
- [ ] **Step 5: Commit** `git add src/board/beat.ts src/board/beat.test.ts && git commit -m "feat(board): beat timing and judging"`.

---

### Task 2: Board generation and movement (pure)

**Files:**
- Create: `src/board/board.ts`
- Test: `src/board/board.test.ts`

**Interfaces:**
- Consumes: `mulberry32`, `hash3` from `src/world/gen.ts`.
- Produces:
  - `export const BOARD_SIZE = 9; MAX_MARKS = 5;`
  - `export interface Cell { x: number; y: number }` (x right, y down; row 0 is the far edge)
  - `export type Dir = 'up' | 'down' | 'left' | 'right'`
  - `export interface Patrol { path: Cell[] }` (a closed loop of adjacent cells; the patrol is at `path[i % path.length]` on hop `i`)
  - `export interface Board { size: number; start: Cell; npc: Cell; gate: Cell; obstacles: Cell[]; marks: Cell[]; patrols: Patrol[] }` (`marks` always has `MAX_MARKS` candidate cells; a mission uses the first N)
  - `export function generateBoard(seed: number): Board` (start `{x:4,y:8}`, npc `{x:5,y:7}` fixed; gate at least 6 Manhattan steps from start; 1 to 3 patrols; 6 to 12 obstacles)
  - `export function move(board: Board, from: Cell, dir: Dir): Cell` (returns `from` when the target is out of bounds, an obstacle or the NPC)
  - `export function patrolCell(p: Patrol, hop: number): Cell`
  - `export function reachable(board: Board): boolean` (BFS from start over non-obstacle, non-NPC cells reaches every mark and the gate)
  - `export const same = (a: Cell, b: Cell): boolean`; `export const near = (a: Cell, b: Cell): boolean` (Chebyshev distance 1 or less)

- [ ] **Step 1: Write failing tests:** `is deterministic per seed and differs between seeds`; `keeps start, npc, gate, marks and obstacles on distinct in-bounds cells`; `places the gate at least 6 steps from the start`; `every seed from 0 to 499 has marks and gate reachable` (calls `reachable`); `patrol paths are loops of adjacent walkable cells`; `patrols never start on the start cell`; `move stops at the edge, at obstacles and at the npc`; `move steps one cell in each direction on open ground`; `patrolCell wraps around the path`.
- [ ] **Step 2: Run** `npx vitest run src/board/board.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `src/board/board.ts`. Use `mulberry32(hash3(seed, 5, 9))`. Place the gate and marks first (retry until distinct and far enough), then obstacles away from the start/npc neighbourhood, rejecting any obstacle that breaks `reachable`; build patrol loops as short rectangles on free cells (a 1 by 3 line walked back and forth is allowed as a loop of adjacent cells).
- [ ] **Step 4: Run** the same command. Expected: all PASS.
- [ ] **Step 5: Commit** `git add src/board && git commit -m "feat(board): seeded board generation and movement"`.

---

### Task 3: Rules: alarm, streak, HP, d20 save (pure)

**Files:**
- Create: `src/board/rules.ts`
- Test: `src/board/rules.test.ts`

**Interfaces:**
- Consumes: `Judgement` from `beat.ts`.
- Produces:
  - `export const MAX_HP = 5; MAX_ALARM = 100;`
  - `export interface Run { hp: number; alarm: number; streak: number; best: number }`
  - `export const newRun = (): Run`
  - `export function applyJudgement(run: Run, j: Judgement): Run` (perfect: streak+1, best updated, alarm -4; good: streak kept, alarm -1; miss: streak 0, alarm +15; alarm clamped 0..MAX_ALARM)
  - `export function trapDc(alarm: number): number` (`8 + floor(alarm/10)`, capped at 18)
  - `export interface Save { roll: number; dc: number; saved: boolean; nat20: boolean; nat1: boolean }`
  - `export function trapSave(rng: () => number, alarm: number): Save` (`roll = 1 + floor(rng()*20)`; saved when `roll >= dc` or nat20; nat1 always fails)
  - `export function applySave(run: Run, s: Save): Run` (failed save: hp-1; nat20: alarm -20)
  - `export function patrolHit(run: Run): Run` (alarm +20, hp-1, streak 0)
  - `export const isDown = (run: Run): boolean`; `export function revive(run: Run): Run` (hp `MAX_HP`, alarm 0, streak 0, `best` kept)

- [ ] **Step 1: Write failing tests:** `perfect raises the streak and lowers the alarm` ; `miss resets the streak and raises the alarm by 15`; `alarm stays within 0 and 100`; `best keeps the highest streak`; `trapDc grows with alarm and caps at 18` (alarm 0 → 8, 50 → 13, 100 → 18); `trapSave: roll 20 always saves, roll 1 always fails` (rng returning 0.99 and 0); `failed save costs 1 hp, nat20 lowers alarm by 20`; `patrolHit costs hp and alarm`; `isDown at 0 hp and revive restores`.
- [ ] **Step 2: Run** `npx vitest run src/board/rules.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `src/board/rules.ts` as pure functions returning new objects.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `git add src/board/rules.ts src/board/rules.test.ts && git commit -m "feat(board): alarm, streak, hp and d20 save rules"`.

---

### Task 4: Board game state machine (pure)

**Files:**
- Create: `src/board/game.ts`
- Test: `src/board/game.test.ts`

**Interfaces:**
- Consumes: Tasks 1 to 3.
- Produces:
  - `export type BoardEvent = { type: 'patrol'; run: Run } | { type: 'down'; run: Run }`
  - `export type Outcome = { type: 'ignored' } | { type: 'hop'; judgement: 'perfect' | 'good'; from: Cell; to: Cell; blocked: boolean; mark: number | null; atGate: boolean; run: Run } | { type: 'miss'; save: Save | null; down: boolean; run: Run }` (`mark` = index of the weak spot just visited, `atGate` true when stepping on an open gate)
  - `export interface BoardGame { readonly board: Board; readonly hero: Cell; readonly run: Run; readonly visited: boolean[]; readonly marks: number; readonly gateOpen: boolean; readonly patrols: Cell[]; setMission(marks: number | null): void; press(dir: Dir, t: number): Outcome; advance(now: number): BoardEvent[]; nearNpc(): boolean; target(): Cell | null }`
  - `export function createBoardGame(board: Board, t0: number, rng: () => number): BoardGame`
- Behaviour: no mission (`marks` 0) means patrols are off (`patrols` is `[]`), a miss changes nothing and returns `save: null`. With a mission, a miss does not move the hero, runs `trapSave`, then `applySave`; a perfect or good press moves one cell with `move` (a blocked move stays but still counts as a hit); stepping on mark `i < marks` sets `visited[i]`; `gateOpen` is true when all `marks` are visited; `atGate` is true on the gate cell while open. `advance(now)` steps patrols at each new hop index and, when a patrol shares the hero's cell, applies `patrolHit` and emits `{type:'patrol'}`; a down hero emits `{type:'down'}`, is moved to `board.start` and revived. `target()` is the first unvisited mark, else the gate when open, else `null`.

- [ ] **Step 1: Write failing tests:** `a perfect press moves the hero one cell`; `a miss in the village changes nothing and runs no save`; `a miss on a mission does not move and may cost hp` (rng 0 → nat1 → hp 4); `stepping on a mark visits it and opens the gate after the last`; `the gate only counts when open` ; `a blocked hop keeps the hero in place`; `patrols are empty without a mission and active with one`; `a patrol landing on the hero costs hp and raises alarm`; `reaching 0 hp sends the hero to start with full hp`; `ignores a second press in the same hop window`; `a long gap moves patrols without a pile-up of hits` (advance across 10 hops produces at most one event); `target points at the next mark, then the gate`; `nearNpc is true next to the npc and false away from it`.
- [ ] **Step 2: Run** `npx vitest run src/board/game.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `createBoardGame` using `createHopGate`, `judge`, `move`, `patrolCell` and the rules. In `advance`, if more than 2 hop indexes passed since the last call, set patrols to their current cells and skip collision for that call.
- [ ] **Step 4: Run** `npx vitest run src/board`. Expected: all board tests PASS.
- [ ] **Step 5: Commit** `git add src/board && git commit -m "feat(board): game state machine"`.

---

### Task 5: Music synth and beat clock

**Files:**
- Create: `src/audio/music.ts`
- Modify: `src/audio/sound.ts` (export the shared context: `export function audioContext(): AudioContext | null`, the existing private `context()` renamed and exported; keep `play`, `startHum` working)
- Test: `src/audio/music.test.ts`

**Interfaces:**
- Consumes: `isMuted` from `sound.ts`.
- Produces:
  - `export const STEP = 0.25` (8th notes; a bar is 8 steps = 2 s)
  - `export interface Layers { kick: boolean; bass: boolean; hat: boolean; arp: boolean; drone: boolean; tension: 0 | 1 | 2 }`
  - `export function layersFor(streak: number, alarm: number): Layers` (kick always on; bass from streak 1; hat from streak 3; arp from streak 6; drone from alarm 30; tension 1 from alarm 50, 2 from alarm 75)
  - `export function scheduleAhead(next: number, now: number, lookahead: number): { steps: Array<{ index: number; time: number }>; next: number }` (all steps with `time < now + lookahead`, spacing `STEP`; `index` counts from the first step passed in as `next` pattern origin: callers keep a running `stepIndex`)
  - `export function chooseClock(ctx: { state: string; currentTime: number } | null): 'audio' | 'performance'` (`'audio'` only when the context exists and `state === 'running'`)
  - `export interface Music { start(): void; stop(): void; setIntensity(streak: number, alarm: number): void; now(): number; readonly t0: number; readonly running: boolean }`
  - `export function createMusic(): Music` (`now()` returns seconds on the chosen clock; `start()` resumes the context from a user gesture, sets `t0` to the next whole `HOP` boundary after now plus 0.5 s, and starts a `setInterval` of 25 ms that calls `scheduleAhead` with a 0.1 s lookahead; when muted the clock and scheduling bookkeeping still run but no nodes are created)
  - Patterns: step index `i % 8`; kick on 0, 2, 4, 6 (each beat); hat on 1, 3, 5, 7; bass on 0, 4 (A-minor pedal around 55 Hz, saw, short); arp walks a minor pentatonic on every step; drone is a held low fifth; tension adds a rising noise-like sweep (a detuned square pair). Frequencies and gains are the builder's call within these shapes.

- [ ] **Step 1: Write failing tests:** `layersFor keeps the kick always on`; `layersFor adds layers as the streak grows` (streak 0 no bass, 1 bass, 3 hat, 6 arp); `layersFor adds drone and tension as alarm rises` (alarm 20 none, 30 drone, 50 tension 1, 75 tension 2); `scheduleAhead returns steps STEP apart up to the lookahead` (from `next=0.1`, `now=0`, `lookahead=1` gives times 0.1, 0.35, 0.6, 0.85 and `next=1.1`); `scheduleAhead returns nothing when next is beyond the lookahead`; `chooseClock uses audio only when the context is running` (null, `{state:'suspended',...}` → performance; running → audio).
- [ ] **Step 2: Run** `npx vitest run src/audio/music.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `music.ts` and the `sound.ts` export. Existing `src/audio/sound.test.ts` must still pass.
- [ ] **Step 4: Run** `npx vitest run src/audio`. Expected: PASS (sound and music).
- [ ] **Step 5: Commit** `git add src/audio && git commit -m "feat(audio): synthesized music and audio beat clock"`.
- [ ] **Step 6: Manual listen check** is done in Task 8's play-through; record in the ledger that it was not heard here.

---

### Task 6: Board view (Three.js)

**Files:**
- Create: `src/render/board.ts`
- Test: `src/render/board.test.ts`
- Modify: `src/render/models.ts` only if a patrol token model is added there (otherwise define the token grid inside `board.ts`)

**Interfaces:**
- Consumes: `Board`, `Cell` (Task 2); `buildGate` from `wildsProps.ts`; `buildModel`, `NPC_MODEL`, `buildRiggedHero`, `applyLook`, `updateWalkRig` from `models.ts`; `Stage`.
- Produces:
  - `export const TILE = 1`
  - `export function cellToWorld(c: Cell, size?: number): { x: number; z: number }` (board centred on the origin; cell `{4,4}` of size 9 maps to `{0,0}`)
  - `export function buildTiles(board: Board): THREE.Group` (alternating two-tint floor and obstacles as at most a few `InstancedMesh`; no mesh per tile)
  - `export interface BoardView { show(o: { board: Board; hero: { cls: HeroClass; look: HeroLook } }): void; hide(): void; setHero(c: Cell): void; hopTo(c: Cell, duration: number): void; stumble(): void; setMission(marks: Cell[] | null, gateOpen: boolean): void; markVisited(i: number): void; setGateOpen(open: boolean): void; setPatrols(cells: Cell[], duration: number): void; flash(j: Judgement | 'hit'): void; readonly active: boolean }`
  - Camera: fixed, tilted about 50 degrees from the horizontal, distance chosen so the whole board fits for the current `camera.aspect` (a portrait window pulls back).

- [ ] **Step 1: Write failing tests** (node, geometry only): `cellToWorld centres the board on the origin`; `cellToWorld spaces neighbours by TILE`; `buildTiles uses a handful of instanced meshes, not one per tile` (mesh count at most 6 for a 9 by 9 board); `buildTiles holds one obstacle instance per obstacle`.
- [ ] **Step 2: Run** `npx vitest run src/render/board.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `board.ts` following the `wilds.ts` pattern: a `THREE.Group` root hidden until `show`, hero from `buildRiggedHero`, NPC from `NPC_MODEL` at `board.npc` facing the start, gate from `buildGate` at `board.gate` shown only with a mission, mark squares as glowing tiles that dim when visited, patrol tokens as small dark voxel figures, a `hopTo` arc tween landing at `duration` seconds, `stumble` as a short sideways shake, `flash` as a brief tile-glow tint. Per-frame work uses `stage.onFrame`. `hide` disposes everything with `disposeVoxelModel`. Fog far is restored on hide.
- [ ] **Step 4: Run** `npx vitest run src/render && npm run typecheck`. Expected: PASS, 0 type errors.
- [ ] **Step 5: Commit** `git add src/render && git commit -m "feat(render): voxel board view"`.

---

### Task 7: Board mode UI

**Files:**
- Create: `src/ui/boardMode.ts`
- Modify: `src/styles/ui.css` (append only), `src/i18n/en.json`, `src/i18n/kk.json`, `src/i18n/ru.json`, `src/i18n/kk.todo-review.md`
- Test: `src/i18n/i18n.test.ts` already enforces identical keys; add `src/ui/boardMode.test.ts` only for pure helpers you extract (`dirForKey(code: string): Dir | null`, `swipeDir(dx: number, dy: number): Dir | null`)

**Interfaces:**
- Consumes: `BoardGame`/`createBoardGame` (Task 4), `Music` (Task 5), `BoardView` (Task 6), `layer`, `el`, `button`, `pixelIcon`, `ICONS` from `dom.ts`, `compass` is not needed.
- Produces:
  - `export interface BoardCallbacks { onTalk(): void; onGate(): void; onSkills(): void; onSettings(): void; isBlocked(): boolean }`
  - `export interface BoardMode { start(o: { seed: number; hero: { cls: HeroClass; look: HeroLook } }): void; stop(): void; setMission(marks: number | null): void; readonly active: boolean; readonly hasMission: boolean }`
  - `export function createBoardMode(root: HTMLElement, stage: Stage, view: BoardView, music: Music, cb: BoardCallbacks): BoardMode`
  - `export function dirForKey(code: string): Dir | null` (ArrowUp/KeyW → up, ArrowDown/KeyS → down, ArrowLeft/KeyA → left, ArrowRight/KeyD → right)
  - `export function swipeDir(dx: number, dy: number): Dir | null` (null when both are under 24 px; larger axis wins)
- Behaviour: on `start`, build the board with `generateBoard(seed)`, create `createBoardGame(board, music.t0, Math.random)`, `view.show`, `music.start()`. Key presses (ignoring `e.repeat`, and ignoring everything while `cb.isBlocked()`) call `game.press(dir, music.now())`; apply the outcome to the view (`hopTo` landing on the downbeat, or `stumble` on miss), call `view.flash`, show a short `Perfect` / `Good` / `Miss` text, update `music.setIntensity(run.streak, run.alarm)`; a mark visit shows `board.markFound`; `atGate` calls `cb.onGate()` once; the E/Space key near the NPC calls `cb.onTalk()`. A frame loop (`stage.onFrame`) calls `game.advance(music.now())` and feeds `view.setPatrols`. HUD: beat ring driven by `phase()`, alarm bar, HP pips, compass arrow toward `game.target()` (screen-space arrow, distance in squares), Talk prompt when `nearNpc()`, bottom bar with Skills and settings buttons like `worldMode`, and an on-screen D-pad plus swipe on the canvas for touch. `stop()` stops the music, clears listeners and the HUD, and calls `view.hide()`.
- New i18n keys (same set in all three languages): `board.hint`, `board.perfect`, `board.good`, `board.miss`, `board.alarm`, `board.hp`, `board.save` (params `roll`, `dc`, result), `board.markFound` (params `n`, `total`), `board.gateLocked`, `board.down`, `board.back`, `board.compass` (params `n`), `board.pad.up`, `board.pad.down`, `board.pad.left`, `board.pad.right`.

- [ ] **Step 1: Write failing tests** for `dirForKey` (all eight keys and `KeyZ` → `null`) and `swipeDir` (right swipe, up swipe, under-threshold → `null`, larger axis wins).
- [ ] **Step 2: Run** `npx vitest run src/ui/boardMode.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `boardMode.ts` and the CSS (reuse the `.hud world-ui` look; the beat ring is a CSS ring that scales with `phase`), add the i18n keys to all three files and the Kazakh drafts to `kk.todo-review.md`.
- [ ] **Step 4: Run** `npx vitest run && npm run typecheck`. Expected: the whole suite PASS (including `i18n.test.ts` and `coverage.test.ts`), 0 type errors.
- [ ] **Step 5: Commit** `git add src && git commit -m "feat(ui): board mode with beat ring, alarm, hp and touch pad"`.

---

### Task 8: Wire the board into the game flow

**Files:**
- Modify: `src/ui/flow.ts`, `src/ui/flow.test.ts`, `src/ui/game.ts`, `src/ui/endScreen.ts` only if the retry label needs it (it already takes `retryLabel`)
- Test: `src/ui/flow.test.ts`

**Interfaces:**
- Produces:
  - `export type RunMode = 'board' | 'world' | 'rooms'`
  - `export const OVERWORLD: 'board' | 'world' = 'board'`
  - `export const runMode = (walkEnabledAtStart: boolean, overworld: 'board' | 'world' = OVERWORLD): RunMode` (`false` → `'rooms'`)
- Behaviour in `game.ts`: `startRun()` picks `runMode(isWalkEnabled())`; `'board'` calls a new `enterBoard()` (creates the `boardView` and `boardMode` at boot next to `wilds`/`worldMode`, hides `world` and `walk`, resets `talking`); `'world'` keeps today's path; `'rooms'` keeps `toContract()`. `worldRun` stays true for both overworld runs and a new `boardRun` boolean marks the board. `talkToNpc()` works for both: the "mission already active" check uses `boardMode.hasMission` when on the board; accepting does the same `dispatch start` or `quickMission` as today, then `boardMode.setMission(Math.min(5, Math.max(3, state.dungeon?.spots.length ?? 3)))`. `enterGate` on the board calls `boardMode.stop()` then `enterDungeon()`. `backToWorld()` for a board run calls `enterBoard()` with a new seed (`worldSeed + missions`) and shows the `board.back` toast. `toTitle()` also stops `boardMode`. Entering the dungeon stops the music (`boardMode.stop()` does this).

- [ ] **Step 1: Write failing tests** in `flow.test.ts`: `runMode picks the board by default when walk is on`; `runMode honours an explicit overworld of world`; `runMode is rooms when walk is off whatever the overworld`. Update the existing expectations that assumed `'world'`.
- [ ] **Step 2: Run** `npx vitest run src/ui/flow.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `flow.ts` and the `game.ts` changes above. Keep the open-world branches compiling and reachable by setting `OVERWORLD = 'world'`.
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run build:web`. Expected: all PASS, 0 type errors, build OK.
- [ ] **Step 5: Commit** `git add src && git commit -m "feat: board overworld in the game flow"`.
- [ ] **Step 6: Play-through** in the Browser pane against `npx vite --port 5176 --host 127.0.0.1` from the worktree: title → hero → board; hop on beat (perfect/good/miss text appears); a miss before a mission costs nothing; talk to Mira (offline fallback is fine), accept; a miss now rolls a d20 and may cost HP; step on every mark; the gate opens and hopping onto it enters the dungeon; the end screen returns to a fresh board; mute switch keeps the game playable and silent; a held arrow key does not spam hops. Record what was seen and what was not (sound is heard by the user, not by this check).

---

### Task 9: Polish, docs, verification

**Files:**
- Modify: `docs/report.md`, `docs/ASSETS.md`, `src/i18n/kk.todo-review.md` (if not done), the board files for tuning
- Create: `docs/screenshots/14-board.png`, `docs/screenshots/15-board-mission.png`

- [ ] **Step 1: Tune feel:** timing windows and music mix from the play-through; confirm the perfect streak audibly adds layers and rising alarm adds the drone and tension (record that it was checked by reading the scheduler output, as the user hears it).
- [ ] **Step 2: Screenshots** of the board before and during a mission with the CDP driver or the Browser pane; save under `docs/screenshots/`.
- [ ] **Step 3: Docs:** add a "Rhythm board" section to `docs/report.md` (what it is, how ThreatScope and D&D connect, how to switch back with `OVERWORLD`, known limits, what was not verified) and mention the synth music in `docs/ASSETS.md` (no audio files).
- [ ] **Step 4: Full verification:** `npm test` (all pass, count recorded), `npm run typecheck` (0 errors), `npm run build:web` (OK).
- [ ] **Step 5: Commit** `git add docs src && git commit -m "docs: rhythm board report and screenshots"`.

**Stretch, only if everything above is done and time remains:** the `npcDm` AI role (schema `{ text: max 160 }`, 6 s timeout, fallback lines in en/kk/ru, mirrored in `electron/ai.ts` with its test) that speaks one line on the first miss, high alarm and arrival. Not part of the cut line.
