# Who does what: dungeon link plan

Plan: `docs/superpowers/plans/2026-12-04-dungeon-link.md`. Spec: `docs/superpowers/specs/2026-12-04-dungeon-link-design.md`.
Base branch for everything: `feat/rhythm-board` (it contains the rhythm board and the open world). Stop-code about 14:00 on 2026-12-05.

Three workers, split so nobody edits the same file at the same time:

| Worker | Tasks | Why |
|---|---|---|
| **Nikita's OpenCode** (Flash, started from the Claude session) | 1 (board fixes), 2 (keyboard layer), 3a (keys on early screens), 3b (keys on dungeon screens), 4 (core Alert and mods), 7 (breach logic) | Mostly small pure logic and mechanical key wiring. |
| **Dimash's OpenCode** | 5a (task logic), 5b (task screens UI), 9 (rounded voxels), 10 (room lighting, stretch) | Self-contained new files and the render look; independent of everything else. |
| **Claude** (in the session) | 3c (HUD keys), 6 (lock the doors), 8 (gate roll screen and carry-over), 11 (docs and final checks), plus review and merging every branch into `feat/rhythm-board` | These edit `game.ts` and `walkMode.ts` and need judgment across the whole flow. |

Order that matters: 2 before 3a/3b/3c; 5a before 5b; 4 and 5b before 6; 6 and 7 before 8; 9 before 10. Tasks 1, 2, 4, 5a, 7 and 9 can all start right now.

## For Dimash: how to start

1. Commit or stash your own local work first (your `index.html`, `vite.config.ts`, `src/i18n/*.json`, `src/styles/ui.css`, `src/ui/walkMode.ts`, `touchControls.ts`). Do not mix it into these branches.
2. Get the base branch and make a branch per task group:
```bash
git fetch origin
git checkout -b dimash/task-screens origin/feat/rhythm-board
npm install
```
3. Run OpenCode with a Flash or Pro model, with this prompt (change the task number):
```text
Read docs/superpowers/oc-rules.md first and follow it. Your job: Task 5a of docs/superpowers/plans/2026-12-04-dungeon-link.md. Do only that task.
```
Do 5a, then 5b, on branch `dimash/task-screens`. Then:
```bash
git checkout -b dimash/look origin/feat/rhythm-board
```
and do Task 9, then Task 10 (stretch, skip if short of time).
4. Push each branch (`git push -u origin <branch>`) and tell Nikita. Claude reviews and merges the branches into `feat/rhythm-board`. Do not open a PR to `main`.

Task 5b adds strings to `en.json`/`kk.json`/`ru.json` and appends CSS to `src/styles/ui.css`; Claude resolves any merge conflict in those two files, so keep your edits as additions only.

## Status (update this table when you finish a task)

All tasks are done. All of them, including Dimash's 5a, 5b, 9 and 10, were built in one session with OpenCode Flash, then reviewed and merged into `feat/rhythm-board` by the reviewer.

| Task | Worker | Status |
|---|---|---|
| 1 Board fixes | Nikita's OpenCode | done |
| 2 Keyboard layer | Nikita's OpenCode | done |
| 3a Keys, early screens | Nikita's OpenCode | done |
| 3b Keys, dungeon screens | Nikita's OpenCode | done |
| 3c HUD keys | Claude | done |
| 4 Core Alert and mods | Nikita's OpenCode | done |
| 5a Task logic | Dimash | done |
| 5b Task screens | Dimash | done |
| 6 Lock the doors | Claude | done |
| 7 Breach logic | Nikita's OpenCode | done |
| 8 Gate roll and carry-over | Claude | done |
| 9 Rounded voxels | Dimash | done |
| 10 Room lighting (stretch) | Dimash | done |
| 11 Docs and final checks | Claude | done |
