# ADR-001: Development Tooling

**Date:** 2026-03-15
**Status:** accepted

## Context

We need to choose a development toolchain for linting, formatting, testing, and building the plugin. The project values bleeding-edge tooling and performance.

## Decision

- **Build:** `tsc` (TypeScript compiler). No bundler — the plugin is loaded in-process by OpenClaw via `jiti`, so we just need compiled JS.
- **Lint:** `oxlint` from the OXC project. Rust-native, fast, zero-config for most rules.
- **Format:** `Oxfmt` from the OXC project. Rust-native Prettier replacement, same ecosystem as oxlint.
- **Test:** `Vitest`. Fast, TypeScript-first, modern API.
- **Node target:** Always latest LTS (Node 24 as of 2026-03).

## Alternatives Considered

- **ESLint + Prettier:** The traditional stack. Slower, more config, JS-based. Rejected in favor of Rust-native OXC tools.
- **Biome:** Rust-native lint + format, but not part of the OXC ecosystem. Oxlint + Oxfmt keeps everything in one family.
- **Vite/Rolldown as bundler:** Not needed — this is a Node.js plugin, not a web app. `tsc` output is sufficient since `jiti` handles module loading.

## Consequences

- Entire lint + format toolchain is from the OXC project (oxlint + oxfmt). Single ecosystem, fast, Rust-native.
- No ESLint ecosystem plugins available. If we need custom lint rules later, we'll need to evaluate options.
- Oxfmt is Prettier-compatible for config, so migration is straightforward if needed.
