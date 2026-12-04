# Assets

| Item | Author | License | Used for | Pre-made? |
| --- | --- | --- | --- | --- |
| ThreatScope `scene/renderer.ts` (renderer setup, bloom then FXAA pass order), adapted into `src/render/stage.ts` and `src/render/post.ts` | our diploma team | ours | rendering and glow | yes (reused, adapted) |
| ThreatScope `scene/lights.ts` (ambient + key light), adapted into `src/render/stage.ts` | our diploma team | ours | scene lighting | yes (reused, adapted) |
| ThreatScope `scene/shaders.ts` (fresnel rim from the shield shader), ported to `rimMaterial` in `src/render/fx.ts` | our diploma team | ours | rim glow | yes (reused, adapted) |
| ThreatScope `viz/arcs.ts` (idea of glowing arcs between nodes), rewritten as `src/render/arcs.ts` for the Lens | our diploma team | ours | Lens arcs between rooms | yes (idea reused, code new) |
| Voxel hero and enemy models, colour palette, crack and particle shaders | Pazun | ours | art | no (written for this game; ThreatScope's `scene/palette.ts` is not reused because it has no game colours) |
| Open-world props (trees, rocks, ruins, campfire), NPC Mira and the dungeon gate in `src/render/wildsProps.ts` and `src/render/models.ts` | Pazun | ours | village and wilderness | no (voxel models built in code, no external art) |
| Rounded voxel cube and per-instance brightness (`roundedVoxelGeometry`, `jitter` in `src/render/voxel.ts`) | our team | ours | softer block look on models, rooms and the board | no (written for this game) |
| Board music and beat clock (`src/audio/music.ts`, Web Audio, no files) | our team | ours | rhythm board backing track and timing | no (synthesized in code) |
| Voice lines in `public/audio/<lang>/` (93 lines in English, Russian and Kazakh), script in `docs/voice-script.md` | our team (recorded by team members) | ours | Oracle, Bad Hacker, Broker and Lens voices | no (recorded for this game) |
| Noto Sans Regular and Bold (`src/assets/fonts/`) | The Noto Project Authors | SIL OFL 1.1 (`OFL.txt` next to the fonts) | UI font; covers Latin, Cyrillic and Kazakh letters | yes (third-party) |
| three | three.js authors | MIT | 3D rendering | yes (third-party) |
| zod | Colin McDermott and contributors | MIT | schema validation of AI output | yes (third-party) |
| Electron | OpenJS Foundation and contributors | MIT | Windows desktop shell | yes (third-party) |
| Vite, Vitest, esbuild, electron-builder, TypeScript | their authors | MIT / Apache-2.0 (TypeScript) | build and test tooling | yes (third-party) |
| Claude (`claude-sonnet-5-5`, `claude-haiku-5-5`) | Anthropic | commercial API terms | live Oracle, contracts, Bad Hacker, Lens answers; also used as a coding assistant and to draft the offline cache and docs | AI tool |
| Game design, story, code, voxel models, UI, texts | Pazun and Dimash | ours | everything else | no (made during the jam) |

## Pre-made work statement

The only code carried over from earlier work is the rendering look of our own diploma project ThreatScope (renderer setup, lights, rim shader, arc idea). It is adapted, not copied wholesale, and is estimated at under 30% of the game, below the 50% limit. No external art, sound or model files are used; all art is generated from code.

No audio files, all sound synthesized in code (`src/audio/sound.ts`, Web Audio API: dice roll, find, report, sell, hit, level up and a quiet background hum). The board music and beat clock are synthesized in `src/audio/music.ts`. A Sound on/off switch in Settings is remembered between launches. The dungeon-link work (task screens, breach roll, rounded voxels, room lighting) added no external assets.

## Notes for the report

- AI tools are unrestricted by the jam rules; we list them above for transparency.
- The open-world code was partly written by AI coding assistants (OpenCode with DeepSeek models and Claude) and reviewed by a human.
- The rhythm board, the dungeon-link tasks and the rounded voxels were built in one session with OpenCode Flash and reviewed and merged by a human reviewer.
- Kazakh texts are machine-drafted and listed in `src/i18n/kk.todo-review.md` for native review.
