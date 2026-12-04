# ThreatScope DnD: report

Dungeon Game Jam SU 2026. Team: Pazun (design, front-end, art), Dimash (cybersecurity, logic, AI).
Repository: https://github.com/0xDimash/threatscope-dnd  ·  itch.io: TODO

Export to PDF/DOCX at the end (5–15 screenshots required). Items marked `SCREENSHOT` need a capture; `TODO` needs a fact from the team.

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

`SCREENSHOT 1:` title screen with language choice. `SCREENSHOT 2:` skill tree with a curse visible.

## 3. Secret words and where they are in play

| Word | Mechanic | Screenshot |
| --- | --- | --- |
| Algorithm | boss fight: ordered response cards | SCREENSHOT 3 |
| Auction | report or sell a weak spot | SCREENSHOT 4 |
| Decryption | Data Vault cipher puzzle | SCREENSHOT 5 |
| Ricochet | boss attack bounces between rooms as arcs | SCREENSHOT 6 |

## 4. Gameplay walkthrough

1. Hero builder (`SCREENSHOT 7`)
2. Contract screen
3. Walkable castle and room search with the d20 (`SCREENSHOT 8`)
4. Weak spot found, report or sell
5. ThreatScope Lens and Ask the Lens (`SCREENSHOT 9`)
6. Boss and end screen with "5 habits for tomorrow" (`SCREENSHOT 10`)

## 5. AI use

Roles: contract generator, Oracle, Bad Hacker, Ask the Lens, spell flavor. Safety: schema validation, clamped values, 6 s timeout, one retry, offline cache fallback, key never reaches the renderer, facts for the Lens are passed in so it cannot invent rooms or numbers, input length capped, injection attempts get a canned refusal. The game is fully playable offline.

## 6. Technology

TypeScript, Three.js (all art built from cubes in code), Vite, Electron (portable Windows exe), Vitest (167 tests across 22 files as of 2026-12-04), zod, GitHub Actions on `windows-latest`. Three languages through `src/i18n/*.json` with a bundled Noto Sans that covers Kazakh letters.

## 7. Assets, tools, licenses

See `docs/ASSETS.md` (reused ThreatScope code, third-party libraries, Noto Sans under OFL 1.1, AI tools). Pre-made work estimate: under 30%.

## 8. Teaching content and ethics

12 weak spots, each with a plain description, real-world name, one-sentence impact and a fix. Companies are fictional and hire the player; no exploit steps. The Auction teaches responsible disclosure.

## 9. Testing

`npm test` runs core, AI, i18n, rendering logic and UI logic tests. Windows exe tested on a clean Windows 10 VM: `TODO` (date, result). 30-second comprehension test with a non-technical player: `TODO`.

## 10. Known limits

- Offline cache has few contracts; live AI gives more variety `TODO: update after cache work`.
- Kazakh texts await native review.
- Witness/Alibi and Heir mechanics not built.
- Exe is unsigned (SmartScreen warning, documented in README).

## 11. Team and split of work

Pazun: design, voxel renderer, UI, art, trailer. Dimash: weak-spot catalog, lessons, game state machine, AI layer, build and release.
