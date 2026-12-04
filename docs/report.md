# ThreatScope DnD: report

Dungeon Game Jam SU 2026. Team: Pazun (design, front-end, art), Dimash (cybersecurity, logic, AI).
Repository: https://github.com/0xDimash/threatscope-dnd  ·  itch.io: TODO

Export to PDF/DOCX at the end (5–15 screenshots required). Items marked `TODO` need a fact from the team.

## 1. The game in one paragraph

A voxel fantasy adventure where a good hacker finds weak spots in fictional companies. Magic is AI: spells cost Tokens, the Oracle mentors, every AI spell has a curse, and Guard Runes (human habits) cure them. Tagline: "Hack the bad guys. Fix the weak spots. Level up your hero."

## 2. Theme fit: "Magic of AI in a fantasy world"

| Fantasy | AI meaning in the game |
| --- | --- |
| Spell | a prompt |
| Mana | Tokens (3 per room) |
| Spellbook | skill tree of AI models |
| Familiar / Oracle | AI companion |
| Spell backfire | curse: hallucination, over-trust, prompt trick, data leak, deepfake |
| Warding | Guard Runes |
| Enchanted item | ThreatScope Lens |
| AI character | the scribe NPC Mira gives the quest |

![Title screen with language choice](screenshots/01-title.png)

![Skill tree with a curse (AI Scout: Hallucination)](screenshots/02-skills.png)

## 3. Secret words and where they are in play

| Word | Mechanic | Screenshot |
| --- | --- | --- |
| Algorithm | boss fight: ordered response cards | ![Boss](screenshots/03-boss.png) |
| Auction | report or sell a weak spot | ![Auction](screenshots/04-auction.png) |
| Decryption | Data Vault cipher puzzle | ![Cipher](screenshots/05-cipher.png) |
| Ricochet | boss attack bounces between rooms as arcs | ![Ricochet arcs in the Lens](screenshots/06-ricochet.png) |

Where each word is a real mechanic (checked in the code on 2026-12-04):

- **Algorithm**: `resolveBoss()` in `src/core/boss.ts` scores the player's ordered cards against the canonical order detect, block, fix, recover; each correct card cuts the damage by 25%. The cards are chosen in `src/ui/bossScreen.ts`.
- **Auction**: `sell()` and `report()` in `src/core/auction.ts`, dispatched from `src/core/game.ts` (`'sell'` and `'report'` actions). Selling pays gold and Greed but marks the room as compromised for the boss; the offer panel is `src/ui/auction.ts`.
- **Decryption**: `cipherPuzzle()` and `checkCipherAnswer()` in `src/ui/cipher.ts` (a Caesar shift the player undoes), shown at the Data Vault door by `src/ui/cipherScreen.ts`. Quick Mission skips the vault, so the cipher appears in New Game only.
- **Ricochet**: every sold room becomes an entry point and the attack hops forward with 30/20/10 base damage (`resolveBoss()` in `src/core/boss.ts`). The same hops are drawn as arcs by `buildFacts()` in `src/core/lens.ts` and `src/render/arcs.ts`, visible in the ThreatScope Lens view. The boss result screen lists the hits as text; the arcs are not drawn there.
- **Heir** (extra word): selling a weak account (`weak_password`, `shared_password`, `no_two_step`, `too_many_admins`) makes the next room an entry point of its own, with a fresh 30/20/10 chain. Code: `heirRooms()` and `chainStarts()` in `src/core/ricochet.ts`, used by `resolveBoss()` and `buildFacts()`. The auction panel warns about it and the Lens tags the room. Tests: `src/core/ricochet.test.ts`.

  ![Lens with an Heir room](screenshots/11-heir-lens.png)

## 4. Gameplay walkthrough

1. Hero builder

   ![Hero builder](screenshots/07-hero.png)
2. Contract screen
3. Walkable castle and room search with the d20

   ![Walkable castle with the Search prompt](screenshots/08-walk.png)
4. Weak spot found, report or sell
5. ThreatScope Lens and Ask the Lens

   ![Lens](screenshots/09-lens.png)
6. Boss and end screen with "5 habits for tomorrow"

   ![End screen](screenshots/10-end.png)

### The rhythm board and the gate

With walk mode on, New Game and Quick Mission now open on a rhythm board instead of the village: a 9 by 9 grid with Mira beside the start, obstacles, patrols and a gate. Arrow keys or WASD hop one square; each hop is judged against the beat. A perfect hop lowers the Alarm by 4 and builds the streak, a good hop lowers it by 1, and a miss adds 15 and resets the streak. Traps roll a d20 against `8 + floor(alarm / 10)` (capped at 18); a failed save costs 1 of the 5 HP. A patrol hit costs 1 HP and adds 20 Alarm. At 0 HP the hero revives at the start with full HP and a clean Alarm.

Talking to Mira (E or Space) accepts a contract and puts 3 to 5 marks on the board, one per weak spot in that dungeon (at least 3, at most 5). The gate stays shut until every mark is visited; stepping onto the open gate starts the breach roll, where board play becomes dungeon difficulty:

`bonus = clamp(min(4, floor(bestStreak / 3)) - floor(alarm / 25) - hpLost, -4, 4)`

The screen shows the three bonus lines, rolls one 3D d20 and adds the bonus to the total:

| Total (d20 + bonus) | Tier | Tokens per room | Report XP | Alert |
| --- | --- | --- | --- | --- |
| natural 20, or 19 and up | Critical breach | 5 | ×1.5 | 0 |
| 14 to 18 | Clean breach | 4 | ×1.25 | 0 |
| 8 to 13 | Narrow breach | 3 | ×1 | 0 |
| natural 1, or 7 and down | Noisy breach | 2 | ×1 | +1 |

A natural 1 is always bad and a natural 20 always critical. The tier's tokens refill each room, the XP multiplier scales the 40 XP a report pays, and Alert is carried for the run: every point of Alert takes 5 off the company's starting integrity in the boss fight. After the end screen the board restarts with the alarm the last mission left behind: 0 after a win, 40 after a loss, 60 if the loss left integrity under 20.

The flow can be switched back to the old village with one constant: set `OVERWORLD = 'world'` in `src/ui/flow.ts`. The mode is decided once when a run starts; with walk mode off the game still uses the old room-to-room scenes.

### Locked doors and the four mini-tasks

Every dungeon room now has its exit door locked until that room's task is solved. A task can be retried as often as needed; a failure only raises Alert, it never blocks the run. Escape leaves a task without solving it, so the door stays shut but the hero can walk away. In the room scenes the Next button (N) opens the task at a locked door; in walk mode the hero is stopped at the door and the prompt reads "Locked. Solve the task to open this door."

| Room | Task | What the player does | Failure |
| --- | --- | --- | --- |
| Reception | Spot the fake message | Three short fictional messages; pick the suspicious one with 1, 2 or 3 | Alert +1 and a new round |
| Server | Patch timing | Press Space when the marker crosses the green zone, three times | Alert +1, hits reset to 0 |
| Vault | Decryption | Type the decoded word (the existing Caesar cipher); Quick Mission skips this room | The door stays shut, no Alert |
| Network | Signal relay | Watch four arrows flash, then repeat them with the arrow keys | Alert +1 and a new sequence |

Solving a task unlocks the door, plays the find sound and shows a toast. The vault also pays its 20 XP once, as before. In the dungeon HUD, Alert is a small counter that turns hot when it is above zero.

### Keyboard map

Every menu is operable with the keyboard alone; the mouse still works. The layer handler clicks the button whose key badge matches, arrows and Tab move focus, and typing in a text field is left alone (Escape still closes).

| Screen | Keys |
| --- | --- |
| Title | `1` Quick Mission, `2` Main character, `3` Settings, `4` About; arrows/Tab and Enter for the language buttons |
| Hero builder | `1`–`3` class, `Enter` play, `Esc` back; typing the name and `Enter` also plays |
| Contract | `Enter` accept |
| NPC dialog | `A` accept, `Esc` leave; `Enter` sends a typed question to Mira |
| Settings | `1` quality, `2` walk mode, `3` sound, `4` offline, `Esc` close |
| Dungeon HUD (room scenes) | `R` roll, `N` next door, `K` skills, `L` Lens, `Esc` settings |
| Rhythm board | Arrows or WASD hop, `E`/`Space` talk to Mira; the on-screen pad and swipes do the same |
| Open world | WASD move, `Shift` run, `E` talk, `Q`/`R` or mouse drag turn the camera |
| Rooms (walk mode off) | WASD or arrows walk, `Shift` run, `E`/`Space` search or interact |
| Mini-tasks | Phishing `1`–`3`, timing `Space`, sequence arrow keys, cipher type and `Enter`; `Esc` leaves any task |
| Auction | `R` report, `S` sell |
| Boss | `1`–`4` add a defence card in order, `Backspace` removes the last, `Enter` plays / continues |
| End screen | `Enter` retry |
| Skill tree | `1`–`9` learn a skill, `Esc` close |
| Lens | `Enter` ask, `Esc` close |
| Lesson card | `Enter` continue |
| Breach roll | `Enter` continue once the dice have landed |

### The look

The shared voxel cube now has its edges pulled in by 18% of its size and pushed back out, which rounds the corners without changing the draw-call count. Each instance also gets a deterministic brightness of 0.94 to 1.06, so a flat colour has some life. Board tiles use lighter blues (0x2a4a7a and 0x35609a), obstacles are a light steel blue (0x9fb4e0) and the board carries its own ambient light, so it switches off with the board. Dungeon rooms use a warm key light (0xffc27a) with a cool fill (0x6f89e0) and deeper fog (near 9.5, far 32), restored when the room is hidden. The open-world ground chunks still build their own square cubes.

### The open world

The hero starts in a small village. Mira, the guild scribe, is an AI NPC who gives the mission. Accepting it puts a dungeon gate in the wilderness 40 to 60 units away in a seeded direction. A compass arrow and a beacon point to it. The world is flat and built from chunks: a seed sets the ground tint and props, and about 25 chunks stay loaded around the hero while the rest unload. Only one dungeon is built at a time. Walking into the gate enters the existing dungeon; when it ends, the hero returns beside the gate and can take the next mission.

Controls: WASD to move, Shift to run, E to talk to Mira, mouse drag or Q and R to turn the camera. The player can type one question to Mira.

## 5. AI use

Roles: contract generator, Oracle, Bad Hacker, Ask the Lens, spell flavor, and the village NPC (`npc`) with NPC chat (`npcChat`). The `npc` role returns Mira's greeting and the contract; `npcChat` answers one typed question. Both are validated by schemas and fall back to hand-written lines in en, kk and ru after a 6 second timeout. The player's text is sent to the model as quoted data. NPC lines never contain real attack steps. Safety: schema validation, clamped values, 6 s timeout, one retry, offline cache fallback, key never reaches the renderer, facts for the Lens are passed in so it cannot invent rooms or numbers, input length capped, injection attempts get a canned refusal. The fallback means the game works with no key and no internet, so it is fully playable offline.

## 6. Technology

TypeScript, Three.js (all art built from cubes in code), Vite, Electron (portable Windows exe), Vitest (404 tests across 48 files at the last full run, typecheck clean, web build OK), zod, GitHub Actions on `windows-latest`. Three languages through `src/i18n/*.json` with a bundled Noto Sans that covers Kazakh letters.

## 7. Assets, tools, licenses

See `docs/ASSETS.md` (reused ThreatScope code, third-party libraries, Noto Sans under OFL 1.1, AI tools). Pre-made work estimate: under 30%.

## 8. Teaching content and ethics

12 weak spots, each with a plain description, real-world name, one-sentence impact and a fix. Companies are fictional and hire the player; no exploit steps. The Auction teaches responsible disclosure.

## 9. Testing

`npm test` runs core, AI, i18n, rendering logic and UI logic tests. At the last full run, 404 tests across 48 test files passed, `npm run typecheck` was clean (0 errors) and `npm run build:web` finished. Windows exe tested on a clean Windows 10 VM: `TODO` (date, result). 30-second comprehension test with a non-technical player: `TODO`.

## 10. Known limits

- Offline cache holds 12 contracts, 12 Oracle lines and 8 boss lines per language; live AI gives more variety.
- Kazakh and Russian strings are machine drafts awaiting a native speaker (see `src/i18n/kk.todo-review.md`), including the new task, breach-roll and Alert strings.
- Witness/Alibi mechanics are not built.
- Sound is synthesized in code (no audio files); it was not listened to by the author of this report, only unit-tested. The board music and its beat clock have not been heard by anyone yet.
- The board mission loop (talk, marks, gate, breach roll, dungeon, return) was not played end to end.
- The breach screen and the 3D dice were not seen in a browser.
- The timing and sequence tasks and the vault cipher lock were not played.
- Key badges were seen on the title, contract and HUD screens; the keys on the other screens were read from the code, not exercised in a browser.
- The rounded voxels and the brighter board were seen in the desktop browser pane on one machine; the frame rate and the room lighting were not measured or checked anywhere else.
- Open-world ground chunks still use square voxels; only the shared voxel models, rooms and board use the rounded cube.
- Quick Mission skips the Data Vault, so the Decryption cipher appears in New Game only.
- Ricochet arcs are drawn in the ThreatScope Lens view; the boss result screen lists the hits as text.
- The chosen language is not remembered between launches (English at start).
- The end screen scrolls at 1280x720 when there are several lessons; the retry button stays pinned.
- Exe is unsigned (SmartScreen warning, documented in README); the board and dungeon-link build has not been tested on the Windows exe.
- The world is flat, with visible seams where per-chunk ground tints meet.
- There are no touch controls in the world yet.
- The headless performance check ran at about 2 to 5 frames per second in software rendering, so the real frame rate was only observed in the desktop browser pane at 60 fps on one machine.
- AI enemies are not implemented.

## 11. Team and split of work

Pazun: design, voxel renderer, UI, art, trailer. Dimash: weak-spot catalog, lessons, game state machine, AI layer, build and release.
