# Offline cache review

`npm run gen:cache` validates `src/content/cache/<lang>.json` with the shared schemas and writes the `lessons.<lang>.json` files.

- **English** content is reviewed.
- **Kazakh and Russian** contracts, Oracle lines and boss lines are drafts. They need a native review before release, same as `src/i18n/kk.todo-review.md`.
- Lesson text is copied from `src/i18n/<lang>.json`, so the existing i18n review list applies to it too.
- The generator validates every contract, Oracle line and boss move with `ContractSchema`, `OracleLineSchema` and `BossMoveSchema`, and refuses to write a file with a missing lesson.
