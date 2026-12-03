# ThreatScope DnD

**Hack the bad guys. Fix the weak spots. Level up your hero.**

ThreatScope DnD is a voxel fantasy game where a good hacker finds weak spots in companies. AI is the magic.

Built for **Dungeon Game Jam SU 2026**.

## Stack

- TypeScript
- Three.js
- Vite
- Electron

## Run

```bash
npm install
npm run dev:web   # browser build
npm run dev       # Electron app
npm test
```

## Build

```bash
npm run build:web   # static browser build in dist-web/
npm run build       # renderer + Electron main
npm run dist        # Windows portable .exe in out/
```

## Team

- **Pazun** — design, rendering, UI
- **Dimash** — cybersecurity, game logic, AI

## Assets

ThreatScope scene code is reused in this project. Every reused or third-party asset is listed in [docs/ASSETS.md](docs/ASSETS.md).
