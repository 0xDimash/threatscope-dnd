# Rhythm board overworld: design

Status: draft for approval, 2026-12-04. Nothing is built yet.
Deadline: stop-code about 14:00 on 2026-12-05 (see `docs/DESIGN.md`). Every step must leave the game shippable.
Branch: `feat/rhythm-board`, cut from `feat/open-world` (PR #39 is open; not merged).

## 1. Intent

The open world (PR #39) works but is big: streaming, collision, camera, no touch support. The user wants something smaller, more dynamic and easier to finish: a chessboard grid where movement is a rhythm game. Every second the player picks a direction and hops one square, on the beat, to synthesized music that reacts to play. It replaces the open world as the overworld. The AI NPC still hands out the mission, and hopping onto the gate square enters the existing dungeon.

It also ties the two themes together. ThreatScope: the board is a fictional company's network, the contract's weak spots are marked squares, patrol squares are detection, off-beat hops raise an alarm. Dungeons and Dragons: the grid is a battle map, beats are turns, a missed beat triggers a d20 save, and the NPC acts as Dungeon Master. Jam theme "AI in a fantasy world": the NPC narrates, and roaming "rogue AI" tokens move on the beat.

## 2. Goals

- A bounded square board (about 9 by 9), drawn as voxel tiles in the existing Three.js scene, with the hero, the NPC (Mira) and a gate square.
- A beat clock driven by the Web Audio clock. 120 BPM; the hero hops every second beat (one hop per second). The player presses a direction (arrows/WASD, swipe or on-screen pad) and the hop lands on the next downbeat. Hit quality: perfect / good / miss by distance to the beat.
- Miss rule: an off-beat press does not move the hero as planned. A d20 trap save runs: high roll is safe, low roll costs a hit point. Every miss also raises an alarm meter. Perfect streaks lower it.
- Procedural synth music, no audio files: kick, bass, arpeggio, hi-hat. It builds on a perfect streak, adds a tension layer and drone as alarm rises, and a patrol token's step lands on a drum hit.
- Board content from the seed: obstacles, weak-spot squares from the accepted contract (3 to 5, fictional, no real exploit steps), patrol tokens that move one square per beat on telegraphed paths, one gate square, a compass/beacon to the gate.
- The NPC and contract flow unchanged: talk, AI greeting with the existing schema/timeout/fallback in en/kk/ru, accept, gate appears. The NPC also gets one short in-character line per notable event (first miss, alarm high, arrival) from the existing `npcChat`-style path with offline fallback.
- Hopping onto the gate enters the dungeon as today; leaving returns to the board beside the gate. With walk mode off in Settings, the old contract screen and room scene stay as they are.
- Playable offline and without a key.

## 3. Non-goals

- Terrain height, free camera, streaming, any open-world code changes (the old code stays in the repo, dormant: see section 6).
- Rhythm inside the dungeon chambers (the dungeon stays as it is).
- Licensed or recorded music. Multiplayer. Saved progress.
- Native Kazakh/Russian review, Windows exe test: human jobs, out of scope.

## 4. Anti-goals (a failure even if it runs)

- Input that feels late: the hop must visibly and audibly land on the beat. Timing drift from using frame time instead of the audio clock.
- Audio that cannot start (browsers need a user gesture) or that stutters; no way to mute.
- Rhythm too hard for a first-time player: a miss must never be an instant fail.
- Real exploit steps or tool commands in any weak-spot or NPC text (existing content guard applies).
- Regressions in the dungeon, the non-walking mode, or existing tests.

## 5. Approaches (chosen with the user, 2026-12-04)

A. **Voxel board in the existing 3D scene, procedural synth music (chosen).** Keeps the voxel look; reuses `sound.ts` Web Audio, the NPC, compass and gate from the open-world branch; music can react to play.
B. Flat 2D HTML/CSS board. Faster, but drops the voxel look and disconnects from the dungeon. Rejected.
C. Recorded or licensed track at a fixed BPM. Needs assets and a licence, is not synthesized, cannot react. Rejected.

Decisions the user made: go with A; keep the old open-world code; the board replaces the open world for dynamic gameplay; wanted synthesized music tied to the beat; ThreatScope and D&D both connect (the user said yes to the connection plan including the d20 miss rule plus alarm meter).

## 6. Design

### 6.1 Pure logic (no Three.js, no DOM, Vitest)
New `src/board/`:
- `beat.ts`: `beatAt(now, t0, bpm)`, `nextDownbeat`, `judge(pressTime, downbeatTime) -> 'perfect'|'good'|'miss'` with windows (about 90 ms and 180 ms; tuning is the builder's).
- `board.ts`: `BoardState`, grid size, `step(state, dir)` (bounds, obstacles), seeded `generateBoard(seed, contract|null)` giving obstacles, weak spots, patrol paths, gate square; `patrolAt(beatIndex)`; collision with a patrol raises alarm.
- `rules.ts`: `trapSave(rng, alarm)` (d20, DC rises with alarm), `alarmDelta(judgement, streak)`, streak handling, hit points.
- All deterministic from a seed and injected RNG.

### 6.2 Music
New `src/audio/music.ts` over the existing mute switch: a lookahead scheduler on `AudioContext.currentTime` (schedule about 100 ms ahead), 120 BPM, step patterns per layer, intensity set by `{streak, alarm}`. It exposes the audio clock for the beat logic (`now()`, `startTime`). Starting requires a user gesture (the existing Start/title click); resume on tab focus; stop on leaving the board.

### 6.3 Rendering
New `src/render/board.ts`, same pattern as `wilds.ts` (`show/hide`): voxel tile floor (two alternating tints), props, NPC (existing `NPC_MODEL`), gate (existing `buildGate`), patrol tokens, weak-spot marks. Hero hop is a short arc tween that finishes exactly on the beat. A beat ring HUD pulses on the beat. Camera: fixed, slightly top-down, no orbit.

### 6.4 UI and flow
- New `src/ui/boardMode.ts` (like `worldMode.ts`): input (keys, swipe, on-screen pad for touch), beat ring, hit feedback text (Perfect/Good/Miss), alarm meter, HP, compass/distance to gate, Talk key near Mira, Skills and settings buttons.
- `game.ts`: a third overworld choice. Flow `enterBoard()`, `backToBoard()`, `talkToNpc` and `enterGate` reused; the old `enterWorld` path stays but is no longer the default (a code constant selects `'board' | 'world'`, default `'board'`). `flow.ts` `runMode` extended with the overworld kind.
- All new strings in `en.json`, `kk.json`, `ru.json` with identical keys; Kazakh drafts listed in `src/i18n/kk.todo-review.md`. Fictional companies only.

### 6.5 AI
Reuse the existing roles. One new small role is allowed only if needed for the DM line (`npcDm`), with schema (text max 160), 6 s timeout, fallback lines in en/kk/ru, mirrored in `electron/ai.ts`. Rogue-AI patrols use no model calls: they are scripted tokens that move on the beat.

## 7. Constraints

- Voxel scale 0.1; hero about 1 unit tall; tile about 1 unit.
- Keep bundle and frame cost low: the board is a handful of instanced meshes.
- Do not edit, stage or revert the teammate's uncommitted edits in the main checkout. Work in this worktree only.
- No attribution lines in commits or PRs. No push, PR or merge without asking.
- Zod schemas for anything from a model; no invented results in reports.

## 8. Order of work and cut line

1. Pure logic and tests: beat judging, board generation, rules.
2. Music scheduler with the audio-clock beat source; manual listen check.
3. Board rendering and hop, with input and beat feedback. Shippable: a board you can hop on to music.
4. NPC, mission, gate, weak spots, patrols, alarm, d20 save, enter and leave the dungeon.
5. Polish: reactive music layers, DM lines, touch pad, i18n review notes, screenshots, report update.

Cut line: stop after step 4 with static music layers (no reactivity) and no DM lines. Stretch: the DM line role.

## 9. Left to the builder

- Exact timing windows, BPM tuning, patterns and scales for the music.
- Board size (7 to 11), obstacle counts, patrol path shapes, DC curve.
- Touch pad layout and exact HUD placement.
- File names inside `src/board/` and test depth (pure logic must be tested; rendering and feel are checked by screenshots and a play-through).

## 10. Calls made without the user (to check)

- 120 BPM with a hop every second beat (one hop per second, as the user asked).
- Board about 9 by 9, hero plus one gate per mission, 1 to 3 patrols.
- Miss = d20 save plus alarm increase (user agreed to this rule); alarm lowers on perfect streaks.
- Board is the default overworld; the open world stays selectable by a code constant, not a Settings option.
- The DM line role is a stretch, not part of the cut line.
- I could not run a builder-check subagent in this session; I read this document as the builder myself.
