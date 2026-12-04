# Open World with an AI NPC Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the courtyard-and-corridor walk mode with a seeded, streamed open world: the hero starts in a village, an AI NPC gives the contract, a dungeon gate appears 40 to 60 units away, and walking into it enters the existing dungeon.

**Architecture:** Pure generation and streaming logic lives in `src/world/` (no Three.js, unit-tested). `src/render/wilds*.ts` turns chunk data into merged instanced voxel meshes and owns the hero, NPC, gate and chase camera. `src/ui/worldMode.ts` is the DOM loop; `game.ts` wires title, hero, village, NPC, gate, dungeon and back. A new `npc` AI role goes through the existing schema, timeout and offline-fallback path.

**Tech Stack:** TypeScript, Three.js 0.187 (InstancedMesh), zod 4, Vitest (node environment, no DOM), Vite.

**Spec:** `docs/superpowers/specs/2026-12-04-open-world-design.md`

## Global Constraints

- Stop-code about 14:00 on 2026-12-05. The game stays shippable after every task; cut line: stop after Task 8 (hand-written NPC lines via `fallbackNpc`), then do Task 9.
- Voxel scale `VOXEL = 0.1`; hero about 1 unit tall. `CHUNK_SIZE = 12`, `LOAD_RADIUS = 2`, `KEEP_RADIUS = 3`, gate distance 40 to 60 units from where the contract was accepted.
- Every user-visible string goes into `en.json`, `kk.json`, `ru.json` with identical keys. New Kazakh strings are listed in `src/i18n/kk.todo-review.md`.
- Fictional companies only; no real exploit steps or tool commands in any line (content guard in `src/content/content.test.ts` applies).
- Offline and keyless play must keep working: every AI role has a fallback.
- No push, no PRs, no CI changes without asking. No attribution lines in commit messages (no Co-Authored-By, no "Generated with").
- Do not touch the main checkout's uncommitted teammate edits (`index.html`, `vite.config.ts`, `src/i18n/*.json`, `src/styles/ui.css`, `src/ui/walkMode.ts`, `src/ui/touchControls.ts`). All work happens in a separate worktree (Task 1).
- Walk mode switched off in Settings must keep the old contract screen and room scene working.

## Review Focus

- Hero pushed diagonally into a tree, rock or hut corner at run speed: slides along it, never ends inside it. (Task 3)
- Hero running diagonally across chunk borders: the chunk under the hero is always loaded, no chunk is built twice, no more than 2 are built per frame. (Task 2)
- Hero spawn, NPC and the return point beside the gate are never inside a prop. (Tasks 1 and 3)
- The model returns a malformed NPC reply (empty greeting, 5000-char greeting, unknown spot ids, missing contract, a timeout): the fallback NPC is used. (Task 9)
- Every NPC fallback in en, kk and ru passes the schema and the banned-content regexes. (Task 7)

---

### Task 1: Worktree and world generation

**Files:**
- Create: `src/world/gen.ts`, `src/world/gen.test.ts`
- Create (in the worktree, copied from the main checkout): `docs/superpowers/specs/2026-12-04-open-world-design.md`, `docs/superpowers/plans/2026-12-04-open-world.md`

**Interfaces:**
- Produces (all in `src/world/gen.ts`):
  - `type Vec2 = { x: number; z: number }` (re-export the one from `../render/walkLogic`)
  - `const CHUNK_SIZE = 12`, `const GATE_TRIGGER = 1.0`, `const GATE_KEEP_OUT = 3.5`
  - `const SPAWN: Vec2 = { x: 0, z: 1.5 }`, `const NPC_POS: Vec2 = { x: 2.5, z: -2 }`
  - `type PropKind = 'tree' | 'pine' | 'rock' | 'ruin' | 'campfire' | 'hut'`
  - `interface Prop { kind: PropKind; x: number; z: number; rot: number; scale: number; radius: number }`
  - `interface ChunkContent { cx: number; cz: number; tint: 0 | 1 | 2; props: Prop[] }`
  - `interface ChunkOpts { density?: number; keepOut?: Array<{ x: number; z: number; r: number }> }`
  - `mulberry32(seed: number): () => number`, `hash3(seed: number, a: number, b: number): number`
  - `chunkKey(cx: number, cz: number): string` (`"cx,cz"`), `parseKey(key: string): { cx: number; cz: number }`
  - `chunkOf(x: number, z: number): { cx: number; cz: number }` (chunk `(0,0)` is centred on the origin, spans -6 to 6)
  - `chunkCentre(cx: number, cz: number): Vec2`
  - `chunkContent(seed: number, cx: number, cz: number, opts?: ChunkOpts): ChunkContent`
  - `gatePlacement(seed: number, origin: Vec2, min?: number, max?: number): Vec2` (defaults 40, 60)
  - `exitPoint(gate: Vec2, village?: Vec2): Vec2`: a point `GATE_TRIGGER + 1.5` from the gate toward the village (default `{x:0,z:0}`)

- [ ] **Step 1: Create the worktree.** From the main checkout run `git worktree add -b feat/open-world /private/tmp/claude-501/s/597241555439/scratchpad/ow feat/ship-docs-cache`, symlink `node_modules` into it (`ln -s <main>/node_modules <worktree>/node_modules`), copy the two docs files into it. All later paths are relative to the worktree. Expected: `git -C <worktree> status` clean except the two docs; `npm test` there passes (the baseline count is recorded in the commit message of Step 7).
- [ ] **Step 2: Write `src/world/gen.test.ts`.** Tests, with exact assertions:
  - `chunkContent` is deterministic: `toEqual` for same `(seed,cx,cz)`; for seed 1 vs 2 over chunks `(1..6, 1..6)` at least one differs.
  - village chunk `(0,0)`: for seeds 1, 2, 3 the props are identical, include a `campfire` and at least one `hut`, and no prop is within `radius + 0.3` of `SPAWN` or `NPC_POS`.
  - every prop of chunks `(-5..5, -5..5)` (except village) lies within `CHUNK_SIZE/2` of its chunk centre; no two props overlap (`dist >= r1 + r2`).
  - `opts.keepOut` is respected: no prop within a keep-out circle; `density: 0` gives 0 props; summed over 20 chunks `density: 0.5` gives fewer props than `density: 1`.
  - `chunkOf(0,0)` is `{0,0}`; `chunkOf(6.01,0)` is `{1,0}`; `chunkOf(-6.01,0)` is `{-1,0}`; `chunkCentre` of any `chunkOf(x,z)` is within `CHUNK_SIZE/2` of `(x,z)`.
  - `gatePlacement` distance from `origin` is in `[40, 60]` for seeds 0..199 and for origin `(NPC_POS)`; deterministic per seed.
  - `exitPoint(gate)` is exactly `GATE_TRIGGER + 1.5` from the gate and closer to `{0,0}` than the gate is; a chunk generated with `keepOut: [{...gate, r: GATE_KEEP_OUT}]` has no prop within `radius + 0.25` of `exitPoint(gate)` (the hero cannot return inside a prop).
- [ ] **Step 3: Run it, expect FAIL** (`npx vitest run src/world/gen.test.ts`: module not found).
- [ ] **Step 4: Implement `src/world/gen.ts`.** Generated chunk: 6 to 12 props times `density`, kinds weighted tree 45, pine 25, rock 20, ruin 7, campfire 3; each prop gets up to 20 position tries (uniform in the chunk, rejected by keep-out circles or overlap). Radii: tree 0.35, pine 0.3, rock 0.3, ruin 0.55, campfire 0.3, hut 1.0. Tint from `hash3`. Village chunk `(0,0)` is a fixed list (campfire near `(0,-1)`, two huts at roughly `(-4,-3)` and `(4.5,-4.5)`, a few rocks) that ignores seed, density and keep-out. `gatePlacement` uses `mulberry32(hash3(seed, 7, 13))` for angle and distance.
- [ ] **Step 5: Run it, expect PASS.**
- [ ] **Step 6: `npm run typecheck`, expect no errors.**
- [ ] **Step 7: Commit** `git add -A && git commit -m "feat(world): seeded chunk generation, gate placement and village layout"`.

### Task 2: Chunk streaming plan

**Files:**
- Create: `src/world/streaming.ts`, `src/world/streaming.test.ts`

**Interfaces:**
- Consumes: `chunkKey`, `parseKey`, `chunkOf` from `gen.ts`.
- Produces: `const LOAD_RADIUS = 2`, `const KEEP_RADIUS = 3`, `const MAX_BUILDS_PER_FRAME = 2`, and `chunkPlan(loaded: ReadonlySet<string>, cx: number, cz: number): { load: Array<{ cx: number; cz: number }>; unload: string[] }`. `load` lists every not-yet-loaded chunk within Chebyshev distance `LOAD_RADIUS`, nearest first (the hero's own chunk first); `unload` lists loaded keys farther than `KEEP_RADIUS`.

- [ ] **Step 1: Write the tests.**
  - empty set at `(0,0)`: `load.length === 25`, `load[0]` is `{cx:0,cz:0}`, `unload` empty.
  - all 25 loaded around `(0,0)`, hero moves to `(1,0)`: `load.length === 5`, `unload` empty (hysteresis).
  - hero at `(2,0)` with the same 25 loaded: `load.length === 10`, `unload.length === 5`.
  - Simulation (Review Focus): start empty, move the hero diagonally in 0.047-unit steps (run speed at 60 fps) for 2000 frames across several chunk borders; each frame apply at most `MAX_BUILDS_PER_FRAME` of `plan.load` and all of `plan.unload`; assert after every frame that the hero's own chunk key is in the loaded set, that no key is loaded twice (loaded is a Set and builds never exceed 2 per frame), and that after 10 frames from empty all 25 around the hero are loaded.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement `chunkPlan`** in `src/world/streaming.ts`.
- [ ] **Step 4: Run, expect PASS; `npm run typecheck`.**
- [ ] **Step 5: Commit** `feat(world): chunk streaming plan with load and keep radii`.

### Task 3: Open-ground movement and compass

**Files:**
- Modify: `src/render/walkLogic.ts` (append; do not change existing exports)
- Modify: `src/render/walkLogic.test.ts`

**Interfaces:**
- Consumes: existing `Vec2`, `WALK_SPEED`, `RUN_SPEED`, `MAX_DT`.
- Produces: `interface Blocker { x: number; z: number; r: number }`, `const HERO_RADIUS = 0.25`, `stepOpen(pos: Vec2, dir: Vec2, running: boolean, dt: number, blockers: readonly Blocker[]): Vec2`, `compass(from: Vec2, to: Vec2, yaw: number): { angle: number; dist: number }` (angle is the clockwise screen rotation in radians, `(-PI, PI]`; `angle = atan2(d.x, -d.z) + yaw`, normalised).

- [ ] **Step 1: Write the tests.**
  - free move: `stepOpen({0,0},{x:0,z:-1},false,0.016,[])` moves `WALK_SPEED*0.016` along -z; `dt: 1` moves the same as `dt: MAX_DT`.
  - head-on into a blocker `{x:0,z:-2,r:0.5}` for 400 steps at run speed: the hero never gets closer than `r + HERO_RADIUS` and ends near it.
  - sliding: blocker at origin `r 0.5`, hero at `(-1, 0)` moving dir `(1, 0.3)` for 100 steps: never inside, final `z` is at least start `z + 0.1`.
  - Review Focus: 1000 steps of seeded-random dirs at run speed among 10 blockers: distance to every blocker is always `>= r + HERO_RADIUS - 1e-9` (starting from a free point).
  - starting inside a blocker (distance 0.1): a step directly away increases the distance; a step toward does not.
  - `compass`: yaw 0, target straight -z gives angle 0; target +x gives `PI/2`; yaw `PI/2` with target at -x gives 0; `dist` equals the hypot.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** `stepOpen`: normalise dir, step `speed * clamp(dt, 0, MAX_DT)`, try the full move, then x-only, then z-only, else stay; a move is blocked when it ends inside any blocker unless it does not reduce the distance to a blocker the hero already overlaps.
- [ ] **Step 4: Run, expect PASS; `npm run typecheck`.**
- [ ] **Step 5: Commit** `feat(render): open-ground movement with sliding collision and compass bearing`.

### Task 4: Props, chunk meshes and the NPC model

**Files:**
- Create: `src/render/wildsProps.ts`, `src/render/wildsChunks.ts`, `src/render/wildsChunks.test.ts`
- Modify: `src/render/models.ts` (add `NPC_MODEL: ModelDef`), `src/render/models.test.ts`

**Interfaces:**
- Consumes: `ChunkContent`, `Prop`, `PropKind`, `CHUNK_SIZE` (gen.ts); `buildVoxelModel`, `VOXEL`; `PALETTE`.
- Produces:
  - `wildsProps.ts`: `WILD_PALETTE: Record<string, number>` (one shared single-letter palette for all props: trunk, leaves, light leaves, pine, stone, dark stone, moss, fire (glow), roof, wood), `WILD_GLOW: string`, `propGrid(kind: PropKind): string[][]` (layers bottom to top, same layout as `buildVoxelModel`; sizes: tree 16 to 24 voxels tall, pine 20 to 28, rock 4 to 8, ruin about 12, campfire about 4 with a glowing top, hut about 20 tall and 20 wide), `voxelCount(kind: PropKind): number`, `buildGate(): THREE.Group` (stone arch about 2.2 units tall with a glowing teal inside and a tall emissive beacon pillar above it).
  - `wildsChunks.ts`: `buildChunk(content: ChunkContent): THREE.Group` (world-space; one ground plane `CHUNK_SIZE` square at the chunk centre with a shared material per tint, plus one `InstancedMesh` per colour key across all props, using each prop's `rot` and `scale`), `disposeChunk(g: THREE.Group): void` (disposes the instanced meshes only; geometry and materials are shared and kept).
  - `models.ts`: `NPC_MODEL: ModelDef`: robed scribe, about 14 voxels tall, using its own palette letters, valid for `toGrid`.

- [ ] **Step 1: Write the tests.** `buildChunk(chunkContent(1,3,4))`: children are the ground plus at most 12 `InstancedMesh`; the sum of instance counts equals the sum of `voxelCount(kind)` over its props; every prop's instance matrices lie within `CHUNK_SIZE/2 + 2` of the chunk centre; the village chunk has a mesh whose material has non-zero `emissiveIntensity`. `disposeChunk` calls `dispose` on each instanced mesh (spy) and does not throw twice. `toGrid(NPC_MODEL)` does not throw and `buildModel(NPC_MODEL)` yields at least one mesh. `propGrid` of every `PropKind` uses only keys present in `WILD_PALETTE`.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** the three files above.
- [ ] **Step 4: Run, expect PASS; `npm run typecheck`.**
- [ ] **Step 5: Commit** `feat(render): voxel props, merged chunk meshes, gate and NPC models`.

### Task 5: The wilds scene

**Files:**
- Create: `src/render/wilds.ts`, `src/render/wilds.test.ts`

**Interfaces:**
- Consumes: `Stage`, `buildRiggedHero`, `applyLook`, `updateWalkRig`, `snapHeading`, `NPC_MODEL`, `buildModel`, `buildGate`, `buildChunk`, `disposeChunk`, `chunkContent`, `chunkPlan`, `MAX_BUILDS_PER_FRAME`, `chunkOf`, `chunkKey`, `getQuality`, `Blocker`, `NPC_POS`, `GATE_KEEP_OUT`.
- Produces:
  ```ts
  export interface Wilds {
    show(opts: { seed: number; hero: { cls: HeroClass; look: HeroLook }; at: Vec2 }): void
    hide(): void
    moveHero(pos: Vec2, heading: number, walking: boolean): void
    setGate(pos: Vec2 | null): void          // places or removes the gate; reloads loaded chunks with the keep-out
    blockers(): readonly Blocker[]           // props of loaded chunks near the hero plus the NPC
    readonly yaw: number                     // camera yaw, 0 = straight behind (keys follow it)
    readonly active: boolean
  }
  export function createWilds(stage: Stage): Wilds
  ```
  Behaviour: `hide` disposes every loaded chunk (only the dungeon exists while inside it; `show` rebuilds from the seed). While active it lowers `scene.fog.far` to 22 (restored on `hide`), builds at most `MAX_BUILDS_PER_FRAME` chunks per frame from `chunkPlan`, disposes unloaded ones, uses density 1 for quality `high` and 0.6 for `low`, puts the NPC at `NPC_POS` facing the village centre, and runs a chase camera like the castle's (distance 3.3, pitch 0.4, drag to orbit, drift back while walking).

- [ ] **Step 1: Write the tests** with a stub stage (`scene: new THREE.Scene()` with a `THREE.Fog`, a `PerspectiveCamera`, `onFrame` that stores callbacks, `renderer.domElement` with no-op `addEventListener`): after `show` and running the frame callback 10 times, the hero's chunk group is in the scene and 25 chunk groups exist; `hide` restores the original fog far, sets `active` false and leaves no chunk groups in the scene; moving the hero 60 units along +x and running frames removes far chunks (group count stays at most 49) and never leaves the hero's chunk unloaded; `setGate(p)` adds exactly one gate object and `setGate(null)` removes it; `blockers()` contains the NPC and the village huts at start; no object is added twice to the scene across a 500-frame walk.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement `createWilds`.**
- [ ] **Step 4: Run, expect PASS; `npm run typecheck`.**
- [ ] **Step 5: Commit** `feat(render): wilds scene with streamed chunks, hero, NPC, gate and chase camera`.

### Task 6: World tick and the walking loop

**Files:**
- Create: `src/world/tick.ts`, `src/world/tick.test.ts`, `src/ui/worldMode.ts`

**Interfaces:**
- Consumes: `rotateDir`, `stepOpen`, `compass`, `Blocker`, `Vec2` (walkLogic); `NPC_POS`, `GATE_TRIGGER` (gen); `createInput`, `KeyState` (exported from `src/ui/walkMode.ts`, import only); `createTouchControls`, `isTouchDevice` (touchControls); `Wilds`.
- Produces:
  - `tick.ts`: `const TALK_REACH = 1.4`; `interface WorldTickIn { pos: Vec2; heading: number; dir: Vec2; running: boolean; dt: number; yaw: number; blockers: readonly Blocker[]; gate: Vec2 | null }`; `interface WorldTickOut { pos: Vec2; heading: number; moving: boolean; nearNpc: boolean; atGate: boolean }`; `worldTick(i: WorldTickIn): WorldTickOut` (`heading = atan2(-d.x, -d.z)` of the camera-rotated direction when `dir` is non-zero, else unchanged; `nearNpc` when within `TALK_REACH` of `NPC_POS`; `atGate` when a gate exists and the new position is within `GATE_TRIGGER` of it).
  - `worldMode.ts`: `interface WorldCallbacks { onTalk(): void; onGate(): void; isBlocked(): boolean }`; `interface WorldMode { start(o: { seed: number; hero: { cls: HeroClass; look: HeroLook }; at?: Vec2 }): void; stop(): void; setMission(gate: Vec2 | null): void; readonly seed: number; readonly gate: Vec2 | null; readonly pos: Vec2 }`; `createWorldMode(root: HTMLElement, stage: Stage, wilds: Wilds, cb: WorldCallbacks): WorldMode`.

- [ ] **Step 1: Write `tick.test.ts`.** Cases: dir zero keeps heading and `moving` is false; dir `(0,-1)` at yaw 0 gives heading 0 and moves toward -z; at yaw `PI/2` the same key moves toward -x; walking into a blocker pinned against it gives `moving: false`; `nearNpc` true at `(NPC_POS.x, NPC_POS.z + 1.2)`, false at 2 units; `atGate` true within `GATE_TRIGGER` of a gate, false with `gate: null`.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement `tick.ts`.**
- [ ] **Step 4: Run, expect PASS.**
- [ ] **Step 5: Implement `worldMode.ts`** following `createWalkMode` in `src/ui/walkMode.ts` (input, touch, hint, prompt, `isBlocked` clears input and hides the prompt). It adds a UI layer with class `hud world-ui` (the existing `isBlocked` selector ignores `.hud` layers) holding the E prompt (`world.talk` near the NPC), a compass arrow rotated by `compass(...)` toward the gate, else toward the village `{0,0}` hidden within 3 units, plus Skills and Settings buttons. Each frame it calls `worldTick`, `wilds.moveHero`, shows prompts, calls `cb.onTalk` on E near the NPC and `cb.onGate` once when `atGate`. New i18n keys in all three files: `world.talk` ("Talk"), `world.hint`, `world.hintTouch`, `world.compass.gate`, `world.compass.village`. This part is DOM code with no unit test; it is checked in Task 10.
- [ ] **Step 6: `npm run typecheck` and `npm test`, expect no errors and all passing.**
- [ ] **Step 7: Commit** `feat(world): world tick and the walking loop with prompt and compass`.

### Task 7: NPC offer data and fallback

**Files:**
- Modify: `src/ai/schemas.ts`, `src/ai/fallback.ts`, `src/ai/ai.test.ts`, `src/content/content.test.ts`, `src/i18n/kk.todo-review.md`

**Interfaces:**
- Produces: `NpcSchema = z.object({ greeting: z.string().min(1).max(280), contract: ContractSchema })`, `type Npc`, `fallbackNpc(lang: Lang, seed: number): Npc` (greeting picked by seed from three hand-written lines per language in `fallback.ts`, contract from `fallbackContract(lang, seed)`), exported `NPC_GREETINGS: Record<Lang, string[]>`.

- [ ] **Step 1: Write the tests.** In `ai.test.ts`: for `lang` in en, kk, ru and seeds 0..50, `NpcSchema.safeParse(fallbackNpc(lang, seed)).success` is true and the contract spots are all in `CATALOG`. In `content.test.ts`: every line in `NPC_GREETINGS` for every language is free of `BANNED_EN` / `BANNED_CYR` matches and is 3 to 280 characters.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** the schema, the greetings (Mira, the guild scribe, friendly and short) and `fallbackNpc`; list the kk lines in `src/i18n/kk.todo-review.md`.
- [ ] **Step 4: Run, expect PASS; `npm run typecheck`.**
- [ ] **Step 5: Commit** `feat(ai): NPC offer schema and offline fallback greetings`.

### Task 8: NPC dialogue and the full flow in `game.ts`

**Files:**
- Create: `src/ui/npcDialog.ts`
- Modify: `src/ui/game.ts`, `src/ui/endScreen.ts` (button label only), `src/styles/ui.css` (dialogue panel and compass styles), `src/i18n/{en,kk,ru}.json`, `src/i18n/kk.todo-review.md`

**Interfaces:**
- Consumes: `createWilds`, `createWorldMode`, `gatePlacement`, `exitPoint`, `NPC_POS`, `fallbackNpc`, `quickMission`, `dispatch`, existing `ai().contract` untouched.
- Produces: `npcDialog.show(root: HTMLElement, v: { greeting: string; company?: { name: string; story: string; worry: string }; note?: string }, h: { onAccept(): void; onLeave(): void }): { hide(): void }` (panel built like `contract.ts`: name `npc.name`, greeting, company block or `note`, buttons `contract.accept` and `npc.leave`).

New keys in all three languages: `npc.name` ("Mira, guild scribe"), `npc.leave` ("Not now"), `npc.quick` ("A small job: three rooms, three weak spots."), `world.missionActive` ("Your mission is waiting at the gate. Follow the arrow."), `world.back` ("Back in the village. Talk to Mira for a new contract."), `end.backToVillage` ("Back to the village").

- [ ] **Step 1: Implement `npcDialog.ts`** and the CSS.
- [ ] **Step 2: Wire `game.ts`.** Create `wilds` and `worldMode` at boot next to `castle` and `walk`. When `isWalkEnabled()` is true: hero builder `onPlay` and `startQuick` call `enterWorld()` instead of `toContract()`. `enterWorld(at?)`: `clear()`, `world.hideAll()`, `walk.stop()`, `worldMode.start({ seed: worldSeed, hero: state.hero, at })` (`worldSeed` is random per run). `onTalk`: if a mission is active, toast `world.missionActive`; else get the offer (`fallbackNpc(lang(), seed)`; quick mode shows `note: t('npc.quick')`), show `npcDialog`; on accept hide it, set `state` exactly as `toContract` does (`quickMission(lang())` in quick mode, otherwise `dispatch({type:'start', ...})` with the offer's contract), compute `gate = gatePlacement(seed, NPC_POS)` and call `worldMode.setMission(gate)`. `onGate`: `worldMode.stop()` then the existing `enterDungeon()`. `isBlocked` also true while the dialogue is open. `toTitle` stops the world mode. End screen retry in the world flow: `state = dispatch(retry)`, `worldMode.setMission(null)`, `enterWorld(exitPoint(gate))`, toast `world.back`; the button label is `end.backToVillage`. With walk mode off, the old flow is unchanged.
- [ ] **Step 3: `npm run typecheck`, `npm test`, expect all passing.**
- [ ] **Step 4: Browser check** (Task 10 lists the full check; here only confirm: title, Main character, play lands in the village; E near Mira opens the dialogue; Accept shows the arrow; walking to the gate enters the dungeon).
- [ ] **Step 5: Commit** `feat(game): village, NPC dialogue, gate and return flow for open-world walk mode`.

### Task 9: The `npc` AI role

**Files:**
- Modify: `src/ai/roles.ts`, `src/ai/ai.test.ts`, `electron/ai.ts`, `electron/ai.test.ts`, `src/ui/game.ts` (the offer call)

**Interfaces:**
- Produces: `Ai.npc(lang: Lang, seed: number): Promise<Npc>` using `withPolicy(() => transport('npc', { lang, seed }), NpcSchema, () => fallbackNpc(lang, seed))`; offline branch returns `fallbackNpc`. `electron/ai.ts`: `SCHEMAS.npc` (`{"greeting":string,"contract":{"companyId":string,"name":string,"story":string,"worry":string,"spots":string[]}}`), `PERSONAS.npc` (Mira, a guild scribe in a fantasy village that hires good hackers; one or two friendly sentences, then a contract about a fictional company; no real attack steps or tools), and the same catalog-id handling the `contract` role uses.

- [ ] **Step 1: Write the tests.** Offline `createAi(null).npc('en', 1)` passes `NpcSchema`. With a transport that returns each of: `{}`, a greeting of 5000 characters, a contract with an unknown spot id, a missing `contract`, a string, and a promise that never resolves (`timeoutMs` shortened or fake timers), `npc()` resolves to a valid `Npc` equal to `fallbackNpc(lang, seed)`. A valid reply passes through unchanged. `buildRequest('npc', ...)` includes the persona and the schema string and never the API key in the body.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** the role and the electron entries; in `game.ts` replace the `fallbackNpc` call with `await ai().npc(lang(), seed)` and show the dialogue after it resolves (a short "..." state while waiting is enough).
- [ ] **Step 4: Run, expect PASS; `npm run typecheck`; `npm test`.**
- [ ] **Step 5: Commit** `feat(ai): npc role with schema check and offline fallback`.

### Task 10: Polish, verification and docs

**Files:**
- Modify: `docs/report.md`, `docs/ASSETS.md` if needed, `src/i18n/kk.todo-review.md`
- Create: `docs/screenshots/12-world.png`, `docs/screenshots/13-npc.png`

- [ ] **Step 1: Build check.** `npm run build:web` and `npm test` pass; record the new test and file counts.
- [ ] **Step 2: Browser check** (static build served on a free port, or `npx vite --port 5175` in the worktree; use the CDP driver in the scratchpad, adding a `world` mode). Verify and report honestly what was and was not seen: the village renders; walking 60+ units in one direction shows no void and no visible pop-in; frame time stays acceptable; E near Mira opens the dialogue in en, kk and ru; Accept shows the arrow and it points at the gate; walking into the gate starts the dungeon with only that mission built; after the end screen the hero is beside the gate, the gate is gone and the compass points home; Settings opened with a movement key held does not keep the hero walking; walk mode off still plays the old flow; Quick Mission works.
- [ ] **Step 3: Screenshots** `12-world.png`, `13-npc.png`.
- [ ] **Step 4: Update `docs/report.md`**: the world, the NPC role and fallback, known limits (flat world, no saved seed, NPC is a briefing not free chat, Kazakh and Russian lines unreviewed, nothing tested on Windows).
- [ ] **Step 5: Final gate.** `npm test`, `npm run typecheck`, `npm run build:web`, all green; `git status` clean.
- [ ] **Step 6: Commit** `docs: report and screenshots for the open world`. Do not push; tell the user the branch name `feat/open-world`, that it forks from `feat/ship-docs-cache`, and what was not verified.
