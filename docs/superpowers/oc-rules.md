# Rules for an OpenCode session working on this plan

Read this first, then do exactly one task from `docs/superpowers/plans/2026-12-04-dungeon-link.md`.

- Work only inside this repository checkout. Do not touch `node_modules`.
- Read the plan's "Global Constraints", your task section, and the spec `docs/superpowers/specs/2026-12-04-dungeon-link-design.md`. Use the exact names and signatures in the task's Interfaces block.
- TDD: write the failing tests from the task first, run them and watch them fail, then implement the minimum, then run them until they pass.
- Edit ONLY the files the task lists under Files. If you need a change in another file, describe it in your final summary instead of making it.
- Run only the test files named in your task while working (`npx vitest run <file>`). Before you finish run `npm test`, `npm run typecheck` and (if the task says so) `npm run build:web`; all must be clean.
- Match the neighbouring style: single quotes, semicolons, 2-space indent, strict TypeScript, no `any`. Fictional content only. Every new user-visible string goes into `en.json`, `kk.json` and `ru.json` with identical keys, and new Kazakh strings are appended to `src/i18n/kk.todo-review.md`.
- No attribution lines in commit messages (no Co-Authored-By, no "Generated with").
- Git: commit on your own branch with a message in the form given in the task, and `git push`. Never push to `main`, never force-push, never merge.
- When done, print a short summary: files changed, the exact commands you ran and their pass/fail result, anything skipped or unverified. If something in the task is impossible or ambiguous, say so instead of guessing.
