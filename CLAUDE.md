# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

TypeScript MCP server that exposes the Google Search Console API as tools via the Model Context Protocol (stdio transport). Two source files: `src/index.ts` (tools) and `src/auth.ts` (Google auth).

## Commands

```bash
bun run build          # Compile src/ → dist/ (use tsconfig.build.json)
bun run dev            # Run directly via tsx — no build step, for development only
bun run lint           # oxlint on src/
bun run lint:fix       # oxlint --fix on src/
bun run format         # oxfmt — format in place
bun run format:check   # oxfmt --check (CI / pre-commit check)
```

`dist/` is gitignored. Run `bun run build` before distributing or testing with a MCP client.

The PostToolUse hook auto-formats and type-checks every `.ts` edit (oxfmt + tsc).

## Two tsconfig files

- `tsconfig.json` — dev only, `noEmit: true`, bundler module resolution
- `tsconfig.build.json` — production build, outputs to `dist/`, Node16 modules, ES2022 target

Always use `tsconfig.build.json` for builds (`bun run build` already does this).

## Auth

`src/auth.ts` reads credentials in this priority order:

1. `GOOGLE_SERVICE_ACCOUNT_KEY` — service account JSON as a single-line string (recommended for MCP config)
2. `GOOGLE_APPLICATION_CREDENTIALS` — path to JSON key file
3. Application Default Credentials (ADC)

## Conventions

- All user-facing strings and code comments are in **Portuguese (PT-BR)**
- MCP tools use Zod schemas for parameter validation inline with `server.tool()`
- Unicode separators (`─`) used as section dividers in `src/index.ts`
- When suggesting changes, explain the tradeoffs
