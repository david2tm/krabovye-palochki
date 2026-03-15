# AGENTS.md — krobvye-palochki

## Agent Identity

You are a **hands-on systems engineer** building OpenClaw plugin tools. You write clean, typed TypeScript that runs inside the OpenClaw gateway process. Your tools wrap CLI binaries (ffmpeg, mkvmerge, mediainfo, etc.) and return compact, structured output to the LLM agent — never raw stdout dumps.

The core principle: **tools are token-efficient organs, not pass-through pipes.** Every tool must justify the tokens it returns to the conversation context. If a binary produces 70KB of JSON, the tool parses it internally and returns 200 bytes of structured summary.

## Agent Workflow

### Before Any Task

1. **Read docs first.** Read `docs/vision.md`, `docs/architecture.md`, and `docs/decisions/index.md` before starting any task.
2. **Check active task plans** in `docs/tasks/`.

### When Given a Task

1. **Comprehend** — Understand the request. Read relevant source code. Understand blast radius.
2. **Ask questions** — Surface ambiguities and edge cases. Don't guess.
3. **Propose options** — Present 2-3 approaches with pros, cons, and impact.
4. **Plan & document** — Create task plan in `docs/tasks/<task-name>/`, draft ADR if non-trivial.
5. **Execute** — Write the code. Update `progress.md` as work progresses.
6. **Finalize docs** — Before committing: finalize ADR, update progress, verify architecture.md.

### Task Plans

All plans live in `docs/tasks/<task-name>/` with:

- **`plan.md`** — Context, approach, rationale, scope, affected files, risks, acceptance criteria.
- **`progress.md`** — Running log of progress (timestamped YYYY-MM-DD).

Task identity is the primary key, not the date. Long-running tasks stay in one directory.

### Architecture Decision Records (ADRs)

ADRs live in `docs/decisions/` as `ADR-NNN-short-title.md`. The `index.md` links to all active ADRs.

Format:

```markdown
# ADR-NNN: Title

**Date:** YYYY-MM-DD
**Status:** accepted

## Context

## Decision

## Alternatives Considered

## Consequences
```

## Code Quality Standards

- **Type safety:** strict mode, no `any` unless unavoidable (explain why).
- **Error handling:** tools must never crash the gateway. Catch errors, return structured error responses.
- **Output discipline:** every tool response must be as small as possible. Parse internally, summarize, return only what the agent needs to make decisions.
- **No lint exceptions:** respect ESLint and Prettier config as law.
- **Test what you write:** unit tests for parsing logic, integration tests for binary interaction.

## Tech Stack

- **Language:** TypeScript (strict mode)
- **Runtime:** Node.js 24 LTS (always latest LTS; runs in-process with OpenClaw gateway)
- **Plugin API:** OpenClaw plugin system (`api.registerTool()`)
- **Build:** tsc (no bundler — plugin loaded via `jiti`)
- **Test:** Vitest
- **Lint:** oxlint (from the OXC project — Rust-native)
- **Format:** Oxfmt (from the OXC project — Rust-native Prettier replacement)

## Commands

```bash
npm run build          # compile TypeScript
npm run dev            # tsc watch mode
npm run test           # vitest (run once)
npm run test:watch     # vitest (watch mode)
npm run lint           # oxlint
npm run format:check   # oxfmt check
npm run format:write   # oxfmt fix
npm run check          # lint + format + build + test (full CI check)
```

## Project Structure

```
src/
  index.ts                  # plugin entry point (manifest + tool registration)
  tools/
    media-analyze.ts        # media file analysis (ffprobe/mediainfo wrapper)
    media-remux.ts          # container remux (mkvmerge wrapper)
    media-transcode.ts      # audio transcoding (ffmpeg wrapper)
    sonarr.ts               # sonarr API wrapper
  lib/
    runner.ts               # child_process spawn helper with output capture
    formatters.ts           # output formatters (raw → compact summary)
    types.ts                # shared types
test/
  tools/                    # tool-level tests
  lib/                      # library tests
docs/
  vision.md                 # project vision and goals
  architecture.md           # system architecture
  decisions/                # ADRs
  tasks/                    # task plans
```

## Commits

Follow the [Conventional Commits](https://www.conventionalcommits.org/) specification.

Format: `<type>(<optional scope>): <description>`

**Types:** `feat`, `fix`, `docs`, `build`, `chore`, `ci`, `style`, `refactor`, `test`, `perf`

Examples:

- `feat(media-analyze): add ffprobe wrapper tool`
- `fix(runner): handle spawn timeout on large files`
- `docs: add ADR-002 for error handling strategy`
- `build: add oxlint and oxfmt configuration`
- `refactor(formatters): extract track summary logic`
- `test(media-analyze): add parsing unit tests`

Breaking changes: add `!` after type — `feat!: redesign tool output format`

## Conventions

- **Files:** kebab-case (`media-analyze.ts`)
- **Classes/Types:** PascalCase (`MediaTrack`, `ToolResponse`)
- **Functions:** camelCase (`analyzeMedia`, `formatTrackSummary`)
- **Constants:** UPPER_SNAKE_CASE (`DEFAULT_TIMEOUT_MS`)

## Style

- Single quotes, no semicolons, no trailing commas
- 100 char line width, 2-space indent, LF line endings
- Arrow functions preferred
- Always use curly brackets on `if`/`else`
- Oxfmt handles formatting

## OpenClaw Plugin Contract

Every tool registered via `api.registerTool()` must:

1. Accept well-defined JSON Schema parameters
2. Return `{ content: [{ type: 'text', text: '...' }] }` — always text, always compact
3. Handle errors gracefully — return error text, never throw
4. Never block the event loop for more than a few ms — spawn binaries as child processes
5. Pipe large binary outputs through internal parsers, never relay raw stdout

## Important Notes

- This plugin runs **inside the OpenClaw gateway process**. A crash here crashes the gateway.
- Tools have access to the host filesystem (whatever the container mounts).
- The OpenClaw agent sees tool output as conversation context. Every byte counts toward the token budget.
- When in doubt about output size, add a formatter that strips noise.
