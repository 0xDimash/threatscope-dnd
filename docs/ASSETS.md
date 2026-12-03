# Assets

| Item | Author | License | Used for | Pre-made? |
| --- | --- | --- | --- | --- |
| ThreatScope `scene/renderer.ts` (renderer setup, bloom then FXAA pass order), adapted into `src/render/stage.ts` and `src/render/post.ts` | our diploma team | ours | rendering and glow | yes (reused, adapted) |
| ThreatScope `scene/lights.ts` (ambient + key light), adapted into `src/render/stage.ts` | our diploma team | ours | scene lighting | yes (reused, adapted) |
| ThreatScope `scene/shaders.ts` (fresnel rim from the shield shader), ported to `rimMaterial` in `src/render/fx.ts` | our diploma team | ours | rim glow | yes (reused, adapted) |
| ThreatScope `viz/arcs.ts` (idea of glowing arcs between nodes), rewritten as `src/render/arcs.ts` for the Lens | our diploma team | ours | Lens arcs between rooms | yes (idea reused, code new) |
| Voxel hero and enemy models, colour palette, crack and particle shaders | Pazun | ours | art | no (written for this game; ThreatScope's `scene/palette.ts` is not reused because it has no game colours) |
| Noto Sans Regular and Bold (`src/assets/fonts/`) | The Noto Project Authors | SIL OFL 1.1 (`OFL.txt` next to the fonts) | UI font; covers Latin, Cyrillic and Kazakh letters | yes (third-party) |
