# Walkable castle: design

Date: 2026-12-04. Owner: Pazun (render and UI lanes). Status: draft, waiting for approval.

## Intent and why

Today the game is a fixed side view with buttons (Roll, Next room, Skills). It works, but it feels like a menu. The goal is to let the player run the hero through the castle with the keyboard: walk to the dungeon gate, enter, walk through the rooms, search weak spots by standing at them, and walk to the last door to face the bad hacker. The game should feel like an adventure, not a form. This also gives the trailer much better footage.

## Goals

- Third-person camera behind the hero (the hero's back is visible, so the skin and outfit picks still matter).
- Move with WASD or arrow keys, run with Shift. Works in Chrome and in the Electron .exe.
- A courtyard hub where the run starts, with the dungeon gate in front of the hero.
- The four chambers (Castle Gate, Rune Server Tower, Treasure Vault, Drawbridge Network) as one continuous corridor behind the gate, plus the boss door at the end.
- Press E (or Space) near a glowing spot to search. The dice roll, lesson card and sell-or-report screen stay as they are, as overlays.
- Walking through a room's far doorway moves to the next room. Walking into the last door starts the boss.
- Quick Mission uses the same path (it has no vault).
- Skills, Settings and Lens stay as HUD buttons, with hotkeys (K, Esc, L). Movement pauses while any panel is open.

## Non-goals

No jumping, combat, physics, gamepad, touch controls or multiplayer. No new art files: everything stays built from cubes in code. No change to the game rules or numbers.

## Anti-goals (what would make this a failure)

- A build where the player can get stuck and cannot finish a run.
- Low quality dropping under 30 fps at 1280x720.
- Breaking the shipped button version before the walking one is solid.

## Constraints

- The jam stop-code is Sat 2026-12-05 about 14:00 (.exe on itch.io, source and README on GitHub). Trailer or deck due 23:59 the same day.
- `src/core` is Dimash's lane and stays untouched. Walking only calls the same `dispatch` actions the buttons call (start, search, next, report, sell, defend). The core decides every number.
- Three languages (en, kk, ru) with identical i18n keys. Plain words in the UI.
- Reused code stays listed in docs/ASSETS.md.

## Approaches considered

1. **One continuous corridor** (rooms in a row, no hub). Closest to "walk in this space" for little extra work.
2. **One room at a time, walkable** (fade between rooms). Least change, but still feels like separate screens.
3. **Courtyard hub, then the dungeon corridor.** Most atmospheric, most work.

Chosen by Pazun: option 3 (courtyard hub). Camera chosen earlier: behind the hero.

## Design

- **World.** One scene "castle": a courtyard (stone ground, castle front with the dungeon gate, torches, a few props) and, behind the gate, the four existing room builders placed in a row along the depth axis with a doorway cut into each back wall. The boss arena sits after the last room.
- **Hero controller.** The hero has a position on the ground and a facing direction. Walk speed and run speed are constants. Movement is clamped to the walkable boxes (courtyard, corridor, doorways). A small bob and tilt on the hero model shows walking (no skeleton).
- **Camera.** Smooth chase camera a short way behind and above the hero, looking at the head. No camera collision.
- **Interaction.** Each room has as many glowing search points as it has weak spots. Standing within reach shows an "E" bubble. Pressing E calls `search`. If the roll fails the point stays; if it succeeds the point becomes the existing crack and the lesson card opens as today.
- **Doors.** Entering the next room's doorway calls `next`. Rooms are one-way: a portcullis drops behind the hero. The last door calls the boss flow. The courtyard gate calls `start` after the contract screen.
- **Flow.** Title, hero builder and contract screen stay as screens. After the contract the hero appears in the courtyard.
- **Safety net.** A Settings toggle "Walk mode" switches back to the classic buttons. The classic version stays working until walk mode is solid. The default is decided at the end.

## Phasing

1. Must: courtyard, gate, corridor with rooms, walking, E to search, doorway to next room, boss door, classic-mode toggle.
2. Should: walk bob, prompt bubbles, an Oracle statue in the courtyard that speaks, hotkeys for menus.
3. Could: lighting touches for the trailer.

If Phase 1 is not solid by Friday night, ship with the classic buttons as the default.

## Left to the builder

Exact speeds, courtyard layout and decoration, walkable box sizes, search point positions, doorway size, and the look of the portcullis.

## Open items

- Real fps on the Windows VM is still unverified.
- The Treasure Vault room has never been seen live; it will be checked as part of this work.
