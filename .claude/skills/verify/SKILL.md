---
name: verify
description: Run lint, format check, and TypeScript build on the project. Use before marking any task done.
---

Run the following in order and report any failures:

1. `bun run lint` — oxlint on src/
2. `bun run format:check` — oxfmt check on src/
3. `bun run build` — TypeScript compilation

If all pass, confirm clean. If any fail, show the errors and suggest fixes.
