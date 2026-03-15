# Task: Initial Project Setup

## Context

The repo has docs and git only — no package.json, no TypeScript config, no tooling. We need the full development foundation before building any tools.

## Approach

Set up a modern, bleeding-edge TypeScript project with Rust-native tooling:

- **TypeScript** (strict mode) compiled with `tsc` — no bundler needed (plugin is loaded via `jiti` in-process)
- **oxlint** for linting (from the OXC project — Rust-native, fast)
- **Biome** for formatting (Rust-native Prettier replacement — oxc doesn't have a formatter yet)
- **Vitest** for testing
- **Node 24 LTS** target (latest LTS as of 2026-03)

## Rationale

- No Vite/Rolldown: this is a Node.js plugin, not a web app. `tsc` is sufficient.
- oxlint over ESLint: faster, simpler config, part of the oxc ecosystem the user wants.
- Biome over Prettier: Rust-native, fast, minimal config. Biome's linter is disabled (oxlint handles that).
- Vitest over Jest: faster, better TypeScript support, modern.

## Scope

### Files to create

- `package.json`
- `tsconfig.json`
- `biome.json`
- `.editorconfig`

### Files to update

- `.gitignore` — remove eslint exception, add Biome cache
- `AGENTS.md` — update tech stack and commands sections
- `docs/decisions/index.md` — link ADR-001

### Files to create (docs)

- `docs/decisions/ADR-001-tooling.md`
- `docs/tasks/initial-setup/plan.md` (this file)
- `docs/tasks/initial-setup/progress.md`

## Acceptance Criteria

- `npm install` succeeds
- `npm run build` succeeds (even with no source files yet)
- `npm run lint` succeeds
- `npm run format:check` succeeds
- `npm run test` succeeds (no tests yet, but exits cleanly)
