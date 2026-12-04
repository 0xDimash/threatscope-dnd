# Dungeon link, locked rooms, keyboard menus and a softer look: design

Status: written 2026-12-04 without a further question round (the user asked to "plan everything and write into tasks"). Calls I made are listed in section 9. Builds on `docs/superpowers/specs/2026-12-04-rhythm-board-design.md` (board already built on branch `feat/rhythm-board`).
Deadline: stop-code about 14:00 on 2026-12-05. Every phase must leave the game shippable; later phases are cut first.

## 1. Intent

After playing the board the user found it does not feel connected to the dungeon, the dungeon rooms need no effort (all doors open), its mini content looks too blocky, and menus need the pointer. They want:
1. The board performance to **affect dungeon difficulty and rewards**, with a dice moment between the two places.
2. **Rooms that lock** until the player solves a short mini-task, and the tasks must **differ** from each other.
3. A **less blocky look**.
4. **Keyboard keys in every menu**, so the pointer is never needed.

## 2. Goals

- Phase 0: two board fixes seen in play: late hop must move at once; the board must be brighter.
- Phase A (keyboard): every screen is operable by keys only. Buttons show their key (a small badge). Number keys pick list items, Enter confirms, Escape backs out, arrows move focus.
- Phase B (locked rooms): reception, server, vault and network each have a different mini-task. A room's exit door stays shut until its task is solved. Failures add Alert (the guards notice) but never block the player for good: unlimited retries.
- Phase C (the link): at the gate a d20 "breach" roll is made with the 3D dice. Board play gives the bonus (best perfect streak up, alarm down, HP lost down). The result tier sets the dungeon's tokens per room, starting Alert and an XP multiplier. The boss result sets the board's starting alarm for the next mission.
- Phase D (look): rounded, softly shaded voxels, light colour variation and better room lighting, without breaking voxel budgets.

## 3. Non-goals

- New dungeon rooms, new bosses, new AI roles, networked play.
- A second dice roll on return (stretch only).
- Rebuilding model art by hand; the look pass is a global shader/geometry change.
- Native Kazakh/Russian review and the Windows exe test (human jobs).

## 4. Anti-goals

- A task that cannot be failed forward: a player must always be able to progress (retry is free; only Alert rises).
- A task that needs the mouse. Keyboard first; mouse still works.
- Real exploit steps or real tool commands in any task text (fictional companies and generic social-engineering/log wording only).
- Regressions: the old room-scene mode (walk mode off), Quick Mission and the existing tests.
- Frame-time or voxel-budget regressions from the look pass.

## 5. Order (agreed principle: independent pieces, cheapest first, look last)

0. Board fixes. A. Keyboard menus. B. Room locks and mini-tasks. C. Gate link. D. Look. E. Docs and verification.

## 6. Design

### 6.1 Rooms and tasks (all pure logic seeded, UI keyboard-driven)
| Room | Task | Keys | Fail effect |
|---|---|---|---|
| reception | Spot the fake: 3 short messages from a fictional company, pick the one that is a phishing attempt | 1, 2, 3 | wrong pick: Alert +1, new round |
| server | Patch timing: a marker sweeps a bar; press Space in the green zone 3 times | Space | miss: Alert +1, reset hits |
| vault | Cipher (existing `cipherScreen`), now required unless Quick Mission | type, Enter | wrong word: no penalty (existing) |
| network | Signal relay: watch 4 arrow signals, repeat them | arrows | wrong: Alert +1, new sequence |
`taskForRoom(room)` returns the kind. Task content is picked by seed; message texts live in i18n (en/kk/ru).

### 6.2 Locks
A `unlocked: Set<RoomId>` in `game.ts`. Walk mode asks `canCross(index)` before a door crossing; if false it blocks the hero at the door and calls `onLocked(index)`, which opens the room's task. In old room-scene mode the Next button runs the same check. Solving adds the room to `unlocked`, shows a short "door opens" flash and plays the `find` sound. Quick Mission skips the vault as today.

### 6.3 Core changes (small)
`Dungeon` gains `alert: number` (0 default) and `mods: { tokens: number; xpMult: number }` (3 and 1 default). `enterRoom` sets tokens from `mods.tokens`. New actions `{ type: 'alert'; n: number }` and `{ type: 'mods'; mods; alert }`. `report` XP is multiplied by `xpMult` (rounded). `resolveBoss` loses integrity by 5 per Alert point before the algorithm is judged (capped so a loss is still possible to avoid with a good algorithm).

### 6.4 Gate link
`src/board/breach.ts` (pure): `breachBonus({ best, alarm, hpLost })` = `min(4, floor(best/3)) - floor(alarm/25) - hpLost` clamped to -4..+4; `breachRoll(rng, bonus)` returns `{ roll, total, tier }` with tier crit (roll 20 or total at least 19), good (14 to 18), ok (8 to 13), bad (7 or less or roll 1); `modsFor(tier)`: crit tokens 5, alert 0, xp x1.5; good 4, 0, x1.25; ok 3, 0, x1; bad 2, alert 1, x1. `alarmAfter(won, integrity)`: win 0, loss 40, bounded. UI `breachScreen` shows the bonus lines, rolls the existing 3D dice, shows the tier and effects, then continues into the dungeon. After the end screen the next board starts with `alarmAfter`.

### 6.5 Keyboard
`layer()` in `dom.ts` installs one `keydown` listener that works only while it is the topmost non-HUD layer. `button(label, onClick, cls, hotkey?)` stores `data-key` and shows a `<kbd>` badge. The listener clicks the matching button; Up/Down/Left/Right/Tab move focus between buttons; the first button is focused on open. HUD (in dungeon): R roll, N next door, K skills, L lens, Esc settings. Inputs (text fields) keep typing; only Escape leaves them.

### 6.6 Look
Replace the voxel cube with a rounded cube (a few segments) in `voxel.ts` instanced meshes, add a tiny per-instance brightness jitter and a soft vertical shade, and tune light/fog in the dungeon scenes. Must keep `models.test.ts` and `wildsChunks.test.ts` budgets green.

## 7. Constraints

All user text in en/kk/ru with identical keys; Kazakh drafts in `src/i18n/kk.todo-review.md`. Fictional content. No attribution lines. Commit and push each passing task to `feat/rhythm-board` (the user said always push); never merge or touch the teammate's uncommitted files in the main checkout. `walkMode.ts` is also edited by the teammate in the main checkout, so Phase B touches it minimally (two optional callbacks) to ease the later merge.

## 8. Approaches considered

For keyboard: (a) per-screen key wiring, (b) one layer-level handler driven by `data-key` (chosen: one place, hints come free). For locks: (a) gate inside `next()` only, (b) also block the hero at the door in walk mode (chosen, both share one predicate). For the look: (a) redraw model art, (b) global rounded and shaded voxels (chosen: cheaper, covers everything).

## 9. Calls I made without the user (to check)

- The four task designs and their keys; unlimited retries with Alert as the cost.
- The breach formula, tiers and effect numbers; Alert costs 5 boss integrity each.
- The boss result sets the next board's alarm (win 0, loss 40).
- The second return roll is a stretch, not planned.
- The look pass is global (rounded, shaded voxels), not a model redraw; it is the first thing cut if time runs short.
- Quick Mission still skips the vault; its other rooms are locked too.
