# Dungeon Link Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect the rhythm board to the dungeon (board play changes difficulty and rewards, with a dice roll at the gate), lock dungeon rooms behind four different keyboard mini-tasks, make every menu keyboard-operable, and soften the blocky look.

**Architecture:** Pure logic first (`src/tasks/`, `src/board/breach.ts`, small `src/core` additions) tested in Vitest; UI screens in `src/ui/`; one layer-level keyboard handler in `dom.ts`; a global voxel geometry/shading change in `src/render/voxel.ts`.

**Tech Stack:** TypeScript, Vite, Vitest (node), Three.js 0.187, zod 4, i18n JSON (en/kk/ru).

**Spec:** `docs/superpowers/specs/2026-12-04-dungeon-link-design.md`. Branch `feat/rhythm-board`, worktree `/private/tmp/claude-501/s/597241555439/scratchpad/rb`. Test: `npx vitest run <file>`; suite `npm test`; types `npm run typecheck`; build `npm run build:web`.

## Global Constraints

- Every user-visible string in `en.json`, `kk.json`, `ru.json` with identical keys; new Kazakh strings appended to `src/i18n/kk.todo-review.md`.
- Fictional companies only; no real exploit steps or tool commands in any task text.
- A task can always be retried; a failure only raises Alert (never blocks forever, never ends the run).
- Every task is operable with the keyboard alone; the mouse keeps working.
- Do not break: the old room-scene mode (walk mode off), Quick Mission (skips the vault), existing tests, voxel budgets (`models.test.ts`, `wildsChunks.test.ts`, `board.test.ts`).
- Commit and push each passing task to `feat/rhythm-board` (user instruction: always commit and push). No attribution lines. Never merge or open PRs without asking. Do not touch the teammate's uncommitted files in the main checkout.
- Existing hotspots: `game.ts` (`roll`, `next`, `openCipher`, `enterGate`, `toBoss`, `toEnd`), `walkMode.ts` (`doorCrossed` then `cb.onDoor`), `core/game.ts` (`dispatch`, `Action`), `core/dungeon.ts` (`Dungeon`, `enterRoom`), `core/auction.ts` (`report` gives 40 XP), `core/boss.ts` (`resolveBoss`, victory at integrity 50 or more).

## Review Focus

- Locked door must not trap the player: retry is free and Escape closes the task without solving it (the door stays shut but the hero can walk away). Tested in Task 6.
- Holding a key must not auto-solve or spam: Space timing counts one hit per press (`e.repeat` ignored); sequence input ignores repeats. Tested in Tasks 4 and 5.
- Keyboard handler must not fire behind another screen or while typing in an input. Tested in Task 2.
- Alert and mods must survive the whole run and reset on a new mission (Task 3 tests).
- Walk mode off and Quick Mission still work (Task 6 play-through).
- Breach bonus is clamped so one great streak cannot make the dungeon trivial (Task 7 test).

---

## Phase 0: board fixes

### Task 1: Late hop moves at once, brighter board

**Files:** Modify `src/board/beat.ts`, `src/board/beat.test.ts`, `src/ui/boardMode.ts`, `src/render/board.ts`.

**Interfaces:**
- Produces: `export function hopDelay(offset: number): number` in `beat.ts`: an early press (`offset < 0`) returns `-offset` (it lands on the downbeat), a press on or after the beat returns `0.12` (a short immediate hop).

- [ ] **Step 1: Write failing tests** in `beat.test.ts`: `hopDelay of an early press waits for the downbeat` (`hopDelay(-0.3)` is 0.3); `hopDelay of a late press is a short hop` (`hopDelay(0.2)` is 0.12; `hopDelay(0)` is 0.12).
- [ ] **Step 2: Run** `npx vitest run src/board/beat.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `hopDelay`, and use it in `boardMode.ts` instead of `HOP - phase` for the hop duration passed to `view.hopTo`.
- [ ] **Step 4: Brighter board** in `src/render/board.ts`: lighter tile tints (the two floor tints about 0x2a4a7a and 0x35609a), brighter obstacle colour, and a stronger ambient light only while the board is shown (restore on hide). No test; verify by a screenshot that the tiles and obstacles read clearly against the background.
- [ ] **Step 5: Run** `npm test && npm run typecheck`. Expected: PASS, 0 errors.
- [ ] **Step 6: Commit and push** `git add src && git commit -m "fix(board): late hops move at once, brighter board" && git push`.

---

## Phase A: keyboard menus

### Task 2: Layer-level key handling

**Files:** Modify `src/ui/dom.ts`; Create `src/ui/keys.ts`, `src/ui/keys.test.ts`; append CSS to `src/styles/ui.css` for `.key-badge`.

**Interfaces:**
- Produces in `keys.ts` (pure): `export function cycleIndex(i: number, n: number, delta: number): number` (wraps; `n` 0 returns -1); `export function hotkeyOf(code: string): string | null` (`Digit1`..`Digit9` → `'1'`..`'9'`, `Enter` → `'Enter'`, `Escape` → `'Escape'`, `KeyA`..`KeyZ` → `'A'`..`'Z'`, `Space` → `'Space'`, else null); `export function focusDelta(code: string): number` (ArrowUp/ArrowLeft -1, ArrowDown/ArrowRight/Tab 1, else 0).
- Produces in `dom.ts`: `button(label, onClick, cls = '', hotkey?: string)` stores `data-key` and appends `<kbd class="key-badge">` showing the key (`Escape` shown as `Esc`); `layer()` installs one window `keydown` listener removed by `hide()`. The listener acts only when its layer is the last `.layer:not(.hud):not(.world-ui)` in the document, and ignores events whose target is an `input`, `textarea` or `select` (except `Escape`, which still triggers the layer's `[data-key="Escape"]` button). A matching `button[data-key]` is clicked; arrows/Tab move focus among the layer's buttons with `cycleIndex`; on creation the first non-disabled button is focused.

- [ ] **Step 1: Write failing tests** for `cycleIndex` (wraps both ways, n 0 gives -1), `hotkeyOf` (`Digit3`, `KeyE`, `Enter`, `Escape`, `Space`, `F5` null) and `focusDelta`.
- [ ] **Step 2: Run** `npx vitest run src/ui/keys.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `keys.ts`, then the `dom.ts` changes. Keep the existing `button` and `layer` call sites compiling (new parameters are optional).
- [ ] **Step 4: Run** `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit and push.**

### Task 3a: Hotkeys on the early screens

**Files:** Modify `src/ui/title.ts`, `src/ui/heroBuilder.ts`, `src/ui/contract.ts`, `src/ui/settings.ts`, `src/ui/npcDialog.ts`; i18n only if a new label is needed (reuse existing labels).
**Interfaces:** Consumes `button(..., hotkey)` from Task 2.
- [ ] **Step 1:** Assign keys: title (Quick Mission `1`, Main character `2`, Settings `3`, About `4`, languages `E`/`K`/`R` is not needed: arrows reach them); hero builder (class choices `1` to `3`, confirm `Enter`, back `Escape`); contract (companies `1` to `9`, start `Enter`, back `Escape`); settings (toggles `1` to `4`, close `Escape`; remove its own duplicate `keydown` handler); npc dialog (Accept `A`, Leave `Escape`, keep `E`/chat input behaviour).
- [ ] **Step 2: Run** `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 3: Verify** each screen in the Browser pane with keys only (record which were seen).
- [ ] **Step 4: Commit and push.**

### Task 3b: Hotkeys in the dungeon screens

**Files:** Modify `src/ui/auction.ts`, `src/ui/bossScreen.ts`, `src/ui/endScreen.ts`, `src/ui/skillTree.ts`, `src/ui/lensPanel.ts`, `src/ui/lessonCard.ts`, `src/ui/cipherScreen.ts`.
- [ ] **Step 1:** Assign keys: auction (Report `R`, Sell `S`), boss screen (the four defence cards `1` to `4` add in order, `Backspace` removes the last, `Enter` confirms), end screen (retry `Enter`, others `1`), skill tree (skills `1` to `9`, close `Escape`), lens panel (ask `Enter` in the input, close `Escape`), lesson card (continue `Enter`), cipher (Enter submits, `Escape` leaves).
- [ ] **Step 2: Run** `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 3: Verify** by keys only in the Browser pane through a Quick Mission to the end (record what was seen).
- [ ] **Step 4: Commit and push.**

### Task 3c: HUD and world keys

**Files:** Modify `src/ui/hud.ts`, `src/ui/game.ts` (key wiring only).
- [ ] **Step 1:** In the dungeon HUD add global keys while the HUD is the only layer: `R` roll, `N` next door, `K` skills, `L` lens, `Escape` settings; show the key on each HUD button. Board and world modes already use E/arrows.
- [ ] **Step 2: Run** `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 3: Commit and push.**

---

## Phase B: locked rooms with mini-tasks

### Task 4: Core Alert and mods (pure)

**Files:** Modify `src/core/dungeon.ts`, `src/core/game.ts`, `src/core/auction.ts`, `src/core/boss.ts`; tests in the matching `*.test.ts`.

**Interfaces:**
- Produces: `Dungeon` gains `alert: number` and `mods: { tokens: number; xpMult: number }` (defaults 0 and `{3, 1}` from `buildDungeon`); `enterRoom` uses `d.mods.tokens`; `Action` gains `{ type: 'alert'; n: number }` (adds to `dungeon.alert`, only in phase `dungeon`) and `{ type: 'mods'; mods: { tokens: number; xpMult: number }; alert: number }` (sets both, only in phase `dungeon`); `report` XP is `Math.round(40 * d.mods.xpMult)`; `resolveBoss` subtracts `5 * d.alert` from the starting integrity.

- [ ] **Step 1: Write failing tests:** `buildDungeon starts with no alert and default mods`; `enterRoom gives tokens from mods`; `alert action adds and is ignored outside the dungeon phase`; `mods action sets mods and alert`; `report XP scales with xpMult` (1.5 gives 60); `resolveBoss lowers integrity by 5 per alert`; `retry resets alert and mods` (a new `start` builds a fresh dungeon).
- [ ] **Step 2: Run** `npx vitest run src/core`. Expected: FAIL.
- [ ] **Step 3: Implement** the changes. Existing tests must still pass unchanged.
- [ ] **Step 4: Run** `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit and push.**

### Task 5a: Task logic (pure)

**Files:** Create `src/tasks/tasks.ts`, `src/tasks/phish.ts`, `src/tasks/timing.ts`, `src/tasks/sequence.ts` and a `*.test.ts` for each.

**Interfaces:**
- `tasks.ts`: `export type TaskKind = 'phish' | 'timing' | 'cipher' | 'sequence'`; `export function taskForRoom(room: RoomId): TaskKind` (reception phish, server timing, vault cipher, network sequence).
- `phish.ts`: `export interface PhishRound { mails: Array<{ key: string }>; fake: 0 | 1 | 2 }`; `export function phishRound(seed: number): PhishRound` (3 distinct message keys of the form `task.phish.m<N>` for N 1 to 8, plus one fake key from `task.phish.f<N>` for N 1 to 8 at the index `fake`; deterministic per seed); `export function checkPhish(round: PhishRound, pick: number): boolean`.
- `timing.ts`: `export interface TimingState { hits: number; need: number }`; `export function zoneAt(seed: number): { centre: number; width: number }` (0..1 bar, width 0.2 to 0.28); `export function markerAt(t: number, seed: number): number` (triangle wave 0..1, period 1.6 s); `export function press(state: TimingState, marker: number, zone: { centre: number; width: number }): { state: TimingState; hit: boolean; done: boolean }` (a miss resets hits to 0; `need` is 3).
- `sequence.ts`: `export type Arrow = 'up' | 'down' | 'left' | 'right'`; `export function sequenceFor(seed: number, length?: number): Arrow[]` (default length 4); `export function step(seq: Arrow[], progress: number, input: Arrow): { progress: number; ok: boolean; done: boolean }`.

- [ ] **Step 1: Write failing tests:** `taskForRoom maps each room to a different kind`; `phishRound is deterministic and the fake sits at the stated index`; `phishRound mail keys are distinct`; `checkPhish accepts only the fake`; `zoneAt stays inside the bar`; `markerAt sweeps 0 to 1 and back`; `press inside the zone adds a hit and the third finishes`; `press outside the zone resets hits`; `sequenceFor is deterministic and has the requested length`; `step advances on the right arrow, fails on the wrong one, done at the end`.
- [ ] **Step 2: Run** `npx vitest run src/tasks`. Expected: FAIL.
- [ ] **Step 3: Implement** with `mulberry32`/`hash3` from `src/world/gen.ts`.
- [ ] **Step 4: Run** `npx vitest run src/tasks`. Expected: PASS.
- [ ] **Step 5: Commit and push.**

### Task 5b: Task screens (UI, keyboard-only)

**Files:** Create `src/ui/taskScreens.ts`, `src/ui/taskScreens.test.ts` (only for any pure helper you extract); modify `src/i18n/en.json`, `kk.json`, `ru.json`, `kk.todo-review.md`, `src/styles/ui.css` (append).

**Interfaces:**
- Consumes Task 5a, `layer`/`button` from `dom.ts`.
- Produces: `export interface TaskResult { solved: boolean; fails: number }`; `export function showPhish(root: HTMLElement, seed: number, onDone: (r: TaskResult) => void): { hide(): void }`; `showTiming(...)` and `showSequence(...)` with the same signature. `Escape` calls `onDone({ solved: false, fails })` without solving. Vault keeps `cipherScreen` (adapt it to report `fails` 0).
- Behaviour: phish shows three message cards labelled `1` `2` `3`; wrong pick counts a fail and deals a new round. Timing draws a bar with a moving marker and a green zone, Space presses (`e.repeat` ignored), shows `hits/3`. Sequence flashes the arrows one by one (about 0.6 s each), then accepts arrow keys (`e.repeat` ignored); a wrong key counts a fail and replays a new sequence.
- i18n keys (same set in all languages): `task.title.phish`, `task.title.timing`, `task.title.sequence`, `task.hint.phish`, `task.hint.timing`, `task.hint.sequence`, `task.ok`, `task.fail`, `task.escape`, plus `task.phish.m1`..`m8` (legitimate fictional messages) and `task.phish.f1`..`f8` (clearly suspicious fictional messages), each one short line with a sender in the text.

- [ ] **Step 1: Write failing tests** for any extracted pure helper (for example the arrow flash schedule `flashTimes(n: number, step: number): number[]` returning start times) and run `npx vitest run src/ui/taskScreens.test.ts`. Expected: FAIL.
- [ ] **Step 2: Implement** the three screens, strings and CSS.
- [ ] **Step 3: Run** `npm test && npm run typecheck`. Expected: PASS (including the i18n key tests).
- [ ] **Step 4: Commit and push.**

### Task 6: Lock the doors

**Files:** Modify `src/ui/walkMode.ts`, `src/ui/game.ts`; test `src/ui/walkMode.test.ts` if a pure helper is added.

**Interfaces:**
- `WalkCallbacks` (in `walkMode.ts`) gains optional `canCross?(index: number): boolean` and `onLocked?(index: number): void`; when `canCross` returns false the hero does not cross, `onLocked` fires once per approach (not every frame), and the walk prompt shows the localized `task.locked` text.
- `game.ts`: `let unlocked = new Set<RoomId>()`, reset at every `startRun`/`backToWorld`/new mission; `isUnlocked(room)` is true when the room is unlocked or (Quick Mission and room is `vault`); `openRoomTask(room)` opens the screen for `taskForRoom(room)` with `seed = Math.floor(Math.random() * 1000)`; on `solved` add to `unlocked`, play `find`, toast `task.ok`; on failures dispatch `{ type: 'alert', n: fails }`; on `solved: false` (Escape) just close. `next()` in the room-scene mode runs the same check before `dispatch next`. The vault now uses the same flow (remove the optional XP-only `openCipher`; solving gives the 20 XP once). Add i18n key `task.locked`.

- [ ] **Step 1: Write failing tests** for any pure helper (for example `shouldFireLocked(prevLocked: boolean, nowLocked: boolean): boolean` true only on the transition) and run it. Expected: FAIL.
- [ ] **Step 2: Implement** the callbacks and game wiring.
- [ ] **Step 3: Run** `npm test && npm run typecheck && npm run build:web`. Expected: all PASS.
- [ ] **Step 4: Play-through** in the Browser pane: a normal mission with keys only: each room's door stays shut until its task is solved; a wrong answer raises Alert (HUD shows it); Escape leaves the task and the door stays shut; Quick Mission skips the vault; walk mode off still works with the Next button. Record what was and was not seen.
- [ ] **Step 5: Commit and push.**

---

## Phase C: the gate link

### Task 7: Breach logic (pure)

**Files:** Create `src/board/breach.ts`, `src/board/breach.test.ts`.

**Interfaces:**
- `export interface BoardStats { best: number; alarm: number; hpLost: number }`
- `export function breachBonus(s: BoardStats): number` = `min(4, floor(best / 3)) - floor(alarm / 25) - hpLost`, clamped to -4..4.
- `export type Tier = 'crit' | 'good' | 'ok' | 'bad'`; `export function breachRoll(rng: () => number, bonus: number): { roll: number; total: number; tier: Tier }` (`roll` is a d20 as in `rollD20`; crit when roll is 20 or total at least 19; bad when roll is 1 or total at most 7; good 14 to 18; else ok).
- `export function modsFor(tier: Tier): { tokens: number; xpMult: number; alert: number }` (crit 5, 1.5, 0; good 4, 1.25, 0; ok 3, 1, 0; bad 2, 1, 1).
- `export function alarmAfter(won: boolean, integrity: number): number` (win 0; loss 40; integrity under 20 on a loss 60).

- [ ] **Step 1: Write failing tests:** `bonus rewards streaks and punishes alarm and hp loss`; `bonus is clamped to -4..4`; `roll 20 is always crit and roll 1 always bad`; `tiers by total` for 14, 8, 7; `modsFor each tier`; `alarmAfter win, loss and heavy loss`.
- [ ] **Step 2: Run** `npx vitest run src/board/breach.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit and push.**

### Task 8: Gate roll screen and carry-over

**Files:** Create `src/ui/breachScreen.ts`; modify `src/ui/boardMode.ts` (expose stats and accept a start alarm), `src/ui/game.ts`, i18n files, `src/styles/ui.css` (append).

**Interfaces:**
- `BoardMode.stats(): BoardStats` (best streak, current alarm, HP lost since the mission started) and `BoardMode.start({ ..., alarm?: number })` (starting alarm).
- `breachScreen.show(root, o: { bonus: number; bonusLines: string[]; roll(): Promise<number>; onDone(r: { roll: number; total: number; tier: Tier }): void }): { hide(): void }`: lists the bonus lines (streak, alarm, HP), runs the 3D dice via the injected `roll()` (game passes the existing `dice.roll()` flow and the same random number), shows the total, the tier name and the effects (tokens, XP, Alert) and a Continue button on `Enter`.
- `game.ts`: `enterGate` for a board run first shows the breach screen; on done it dispatches `{ type: 'mods', mods: {tokens, xpMult}, alert }` and then `enterDungeon()`. `toEnd`/`backToWorld` for a board run restarts the board with `alarm: alarmAfter(state.won, integrity)`.
- i18n keys: `breach.title`, `breach.streak`, `breach.alarm`, `breach.hp`, `breach.tier.crit`, `breach.tier.good`, `breach.tier.ok`, `breach.tier.bad`, `breach.effects`, `breach.continue`, `hud.alert`.
- The HUD shows Alert (a small counter) in the dungeon.

- [ ] **Step 1: Write failing tests** for any pure helper you extract (for example `bonusLines(s: BoardStats, t: (k: string, p?: Record<string, string | number>) => string): string[]`).
- [ ] **Step 2: Implement** the screen, the stats, the carry-over and the HUD counter.
- [ ] **Step 3: Run** `npm test && npm run typecheck && npm run build:web`. Expected: PASS.
- [ ] **Step 4: Play-through:** hop with a few perfect hits, finish a mission; the gate roll appears with the bonus lines; the dungeon shows the tokens and Alert from the tier; after the boss the next board starts with the carried alarm (win 0, loss 40). Record what was and was not seen.
- [ ] **Step 5: Commit and push.**

---

## Phase D: a softer look (cut first if short of time)

### Task 9: Rounded, shaded voxels

**Files:** Modify `src/render/voxel.ts` (shared geometry and shading); tests in `src/render/models.test.ts` and `wildsChunks.test.ts` must stay green; add `src/render/voxel.test.ts`.

**Interfaces:** `export function roundedVoxelGeometry(size: number, segments?: number): THREE.BufferGeometry` (a box with softened edges, segments default 2, vertex count under 200); `SHARED_GEOMETRY` uses it. `export function jitter(index: number): number` returns a deterministic brightness factor 0.94 to 1.06 applied per instance colour.

- [ ] **Step 1: Write failing tests:** `roundedVoxelGeometry has a sane vertex count and fits its size`; `jitter stays within 0.94 and 1.06 and is deterministic`.
- [ ] **Step 2: Run** `npx vitest run src/render/voxel.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** and apply the jitter where instance colours are set. Keep draw-call counts unchanged.
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run build:web`. Expected: PASS.
- [ ] **Step 5: Screenshots** before/after of the title, the board and one dungeon room; save to `docs/screenshots/` and note any frame-time change seen in the Browser pane.
- [ ] **Step 6: Commit and push.**

### Task 10: Room lighting and dressing (stretch)

**Files:** Modify `src/render/castle.ts`, `src/render/rooms.ts` lights and fog only; no new models.
- [ ] **Step 1:** Warm key light plus cool fill per room, a little more fog depth; check that props and doors read clearly in screenshots.
- [ ] **Step 2: Run** `npm test && npm run typecheck`. Expected: PASS. **Step 3: Commit and push.**

---

## Phase E: docs and verification

### Task 11: Docs and final checks

**Files:** Modify `docs/report.md`, `docs/ASSETS.md`, `src/i18n/kk.todo-review.md`.
- [ ] **Step 1:** Report sections: the board link and breach roll, the four mini-tasks and locks, keyboard map (a table of keys per screen), the look change, known limits and what was not verified (music by ear, real frame rate elsewhere, Windows exe, native language review).
- [ ] **Step 2:** `npm test` (record the count), `npm run typecheck` (0 errors), `npm run build:web` (OK).
- [ ] **Step 3: Commit and push.**

## Order and parallel work

Phase 0 and Phase A can run first; inside Phase A, Tasks 3a, 3b, 3c can run in parallel after Task 2 (disjoint files). Task 4 and Task 5a can run in parallel with Phase A (disjoint files). Task 5b needs 5a; Task 6 needs 2, 4, 5b (it edits `game.ts`, so no other task edits `game.ts` at that time; Task 3c also edits `game.ts`, so run 3c before Task 6). Task 7 can run any time; Task 8 needs 6 and 7. Task 9 is independent of all of them (edits `voxel.ts` only) and can start any time after Phase 0; Task 10 after 9. Cut line if short of time: stop after Phase C and skip Phase D.
