# Mira's briefing and plan choice

Spec and plan in one (small change). The user asked on 2026-12-04: the talk window with Mira has a text box that is not useful without AI, so replace it with a better way of giving instructions, and (chosen: "Briefing + plan") add a plan choice that matters.

## Intent
Mira's window becomes a keyboard-driven mission briefing. The player learns what the job is, how the board works and what to watch for, then picks an approach before accepting. The free-text box stays only when a real AI is available.

## Design (my calls, to check)
- **Briefing card:** greeting, company and worry (as today), then `Marks: N`, `Risk: Low / Medium / High`, one instruction line (hop onto each mark, then the gate).
- **Risk:** `riskOf(marks, patrols)`: high when marks is 5 or more, or patrols is 3 or more; low when marks is 3 or fewer and patrols is 1 or fewer; otherwise medium.
- **Questions (keys 1 to 3), answers shown in the card, no AI:** 1 "What's the job?" repeats company, worry and mark count; 2 "How do I get through?" explains the beat, alarm and marks (long form the first time, tracked in localStorage `tsdnd.briefed`, a short form after); 3 "Any advice?" says "Keep an eye out for: <title of the first weak spot's lesson>" (a generic tip when unknown). No exploit steps.
- **Plan (keys C, S, B; default Steady):** Careful: +2 to the breach roll bonus (added after the usual -4..4 clamp), report XP x0.85. Steady: no change. Bold: report XP x1.25 and 1 fewer token per room (never below 1). The plan shows in the gate roll's bonus lines.
- **Accept:** `A` as today, now `onAccept(plan)`. `Esc` leaves.
- **Chat box:** shown only when the AI is actually usable (not offline mode and a transport exists); otherwise hidden.
- All new strings in en/kk/ru, Kazakh drafts in `src/i18n/kk.todo-review.md`. Fictional content only.

## Tasks (Flash sessions; M2 and M3 run in parallel after M1)
- **M1 (pure):** `src/board/briefing.ts` + `briefing.test.ts`. Exports: `type Plan = 'careful' | 'steady' | 'bold'`; `type Risk = 'low' | 'medium' | 'high'`; `riskOf(marks: number, patrols: number): Risk`; `planBonus(plan: Plan): number` (careful 2, else 0); `applyPlan(m: { tokens: number; xpMult: number; alert: number }, plan: Plan): { tokens: number; xpMult: number; alert: number }` (xpMult rounded to 2 decimals); `briefedBefore(): boolean` and `markBriefed(): void` (localStorage `tsdnd.briefed`, in-memory fallback).
- **M2 (UI):** `src/ui/npcDialog.ts`, `src/styles/ui.css` (append), i18n x3 + `kk.todo-review.md`, optional `src/ui/npcDialog.test.ts` for pure helpers. New signature: `NpcDialogView` gains `brief: { marks: number; risk: Risk; lessonTitle: string | null; firstTime: boolean }`; `show(root, v, h: { onAccept(plan: Plan): void; onLeave(): void; onAsk?(q: string): Promise<string> })`. Buttons: questions `1` `2` `3`, plans `C` `S` `B` (selected one highlighted, default S), Accept `A`, Leave `Escape`. Keys must not fire while typing in the chat input.
- **M3 (integration):** `src/ui/game.ts`, `src/ui/breachScreen.ts` (+ its test). In `talkToNpc`: compute `marks` (clamp 3..5 of the contract's spot count, 3 for Quick Mission), `patrols = generateBoard(worldSeed + missions).patrols.length`, `risk = riskOf(...)`, `lessonTitle` from the CATALOG lesson of the first spot (null for Quick Mission), `firstTime = !briefedBefore()` then `markBriefed()` on accept; pass `onAsk` only when AI is usable; store `missionPlan` on accept; in the gate roll add `planBonus(plan)` to the bonus and a bonus line `breach.plan`; apply `applyPlan(modsFor(tier), plan)` when dispatching `mods`; reset `missionPlan` to 'steady' after the mission. Show the plan in the breach lines only when not steady.
- **Verify:** `npm test`, `npm run typecheck`, `npm run build:web`; then I check the dialog in the browser by keys (1, 2, 3, C, B, A).
