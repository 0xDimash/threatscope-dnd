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

## 5. AI use

Roles: contract generator, Oracle, Bad Hacker, Ask the Lens, spell flavor. Safety: schema validation, clamped values, 6 s timeout, one retry, offline cache fallback, key never reaches the renderer, facts for the Lens are passed in so it cannot invent rooms or numbers, input length capped, injection attempts get a canned refusal. The game is fully playable offline.

## 6. Technology

TypeScript, Three.js (all art built from cubes in code), Vite, Electron (portable Windows exe), Vitest (192 tests across 25 files as of 2026-12-04), zod, GitHub Actions on `windows-latest`. Three languages through `src/i18n/*.json` with a bundled Noto Sans that covers Kazakh letters.

## 7. Assets, tools, licenses

See `docs/ASSETS.md` (reused ThreatScope code, third-party libraries, Noto Sans under OFL 1.1, AI tools). Pre-made work estimate: under 30%.

## 8. Teaching content and ethics

12 weak spots, each with a plain description, real-world name, one-sentence impact and a fix. Companies are fictional and hire the player; no exploit steps. The Auction teaches responsible disclosure.

## 9. Testing

`npm test` runs core, AI, i18n, rendering logic and UI logic tests. Windows exe tested on a clean Windows 10 VM: `TODO` (date, result). 30-second comprehension test with a non-technical player: `TODO`.

## 10. Known limits

- Offline cache holds 12 contracts, 12 Oracle lines and 8 boss lines per language; live AI gives more variety.
- Kazakh texts (UI and offline cache) are machine drafts and await native review; Russian awaits a native read too.
- Witness/Alibi mechanics are not built.
- Sound is synthesized in code (no audio files); it was not listened to by the author of this report, only unit-tested.
- Quick Mission skips the Data Vault, so the Decryption cipher appears in New Game only.
- Ricochet arcs are drawn in the ThreatScope Lens view; the boss result screen lists the hits as text.
- The chosen language is not remembered between launches (English at start).
- The end screen scrolls at 1280x720 when there are several lessons; the retry button stays pinned.
- Exe is unsigned (SmartScreen warning, documented in README) and has not been tested on Windows yet.

## 11. Team and split of work

Pazun: design, voxel renderer, UI, art, trailer. Dimash: weak-spot catalog, lessons, game state machine, AI layer, build and release.
