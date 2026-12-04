# ThreatScope DnD

**Hack the bad guys. Fix the weak spots. Level up your hero.**

ThreatScope DnD is a voxel fantasy adventure. You are a good hacker. Fictional companies hire you to find their weak spots before the bad hackers do. In this world, magic is AI: spells cost Tokens, the Oracle is your mentor, and every AI spell comes with a curse.

Made for **Dungeon Game Jam SU 2026** (Windows, 16+). Languages: English, Kazakh, Russian.

## Play

1. Download `ThreatScopeDnD.exe` from the itch.io page (link: TODO before submission) or from the latest GitHub Actions run (`ThreatScopeDnD-windows` artifact).
2. Double-click it. It is portable: no installer, no internet needed.
3. Windows may show **"Windows protected your PC"** (SmartScreen) because the file is not code-signed. Click **More info**, then **Run anyway**.

Try **Quick Mission** on the title screen first: about 60 seconds, one company, one boss.

### Controls

| Key | Action |
| --- | --- |
| W A S D or arrow keys | walk through the castle |
| E or Space | interact (search a room, open a door) |
| Mouse drag | rotate the camera around the hero |

## How the game works

- **Find:** each company is a dungeon with 4 rooms. Roll a d20 in each room to find weak spots.
- **Fix:** report a weak spot for XP and Trust, or sell it at the **Auction** for gold. A sold weak spot becomes the Bad Hacker's way in, and his attack **ricochets** from room to room.
- **Level up:** spend skill points on AI spells and Guard Runes (human habits). Every AI spell has a curse; a Guard Rune is its cure.
- **Boss:** build a short response **algorithm** (detect, block, fix, recover) from skill cards.
- **Vault door:** solve a cipher (**decryption**) to open it.
- **ThreatScope Lens:** an AI eye that shows attack arcs and answers questions about the company.

All companies are fictional. The game teaches what is wrong and how to fix it, never how to break in.

## Secret words

| Word | Where it appears in play |
| --- | --- |
| Algorithm (Алгоритм) | boss fight: ordered response cards |
| Auction (Аукцион) | report or sell a weak spot |
| Decryption (Дешифровка) | cipher puzzle at the Data Vault door |
| Ricochet (Рикошет) | boss attack bounces between linked rooms, drawn as arcs |

## AI is optional

The game is fully playable offline from a built-in cache. To turn live AI on, open **Settings** and paste your own API key. The key is stored in the Electron user config on your machine, never in the repo or the build, and it never reaches the game page. Roles that call the AI: contract generator, Oracle, Bad Hacker, Ask the Lens, spell flavor. Every call is schema-checked, has a 6 second timeout and one retry, then falls back to the cache. Models used: `claude-sonnet-5-5` for narration and `claude-haiku-5-5` for fast roles.

## Develop

```bash
npm install
npm run dev:web   # browser build at http://localhost:5174
npm run dev       # Electron app
npm test          # unit tests (Vitest)
npm run typecheck
npm run dist      # portable Windows exe in release/ (run on Windows)
```

For live AI in the browser build, start it with `ANTHROPIC_API_KEY` set; a small dev proxy holds the key on the server side. Without it, the browser build plays offline.

CI (`.github/workflows/build-win.yml`) runs typecheck, tests and the Windows build on every push and pull request, and uploads the exe.

## Stack

TypeScript, Three.js (all art is built from code-made cubes), Vite, Electron, Vitest, zod, electron-builder.

## Team

- **Pazun**: design, rendering, UI, art, trailer
- **Dimash**: cybersecurity content, game logic, AI

## Assets and pre-made work

ThreatScope scene code (our diploma project) was reused and adapted. Every reused or third-party item, AI tools and licenses are listed in [docs/ASSETS.md](docs/ASSETS.md).
