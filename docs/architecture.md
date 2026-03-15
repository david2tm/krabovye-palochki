# Architecture

## Overview

krobvye-palochki is an OpenClaw plugin — a TypeScript module loaded in-process by the OpenClaw gateway via `jiti`. It registers custom tools that the LLM agent can call instead of the generic `exec` tool. Each tool wraps a CLI binary, parses its output internally, and returns a compact summary.

## How OpenClaw Plugins Work

```
OpenClaw Gateway (Node.js)
  │
  ├── loads plugin via jiti (in-process, no sandbox)
  │
  ├── plugin calls api.registerTool() for each tool
  │
  └── agent calls tool → plugin's execute() runs
        │
        ├── spawns child process (ffprobe, mkvmerge, etc.)
        ├── captures stdout/stderr
        ├── parses output
        └── returns compact text to agent context
```

## Plugin Entry Point

`src/index.ts` exports a default function that receives the OpenClaw plugin API:

```typescript
export default function register(api: OpenClawPluginAPI) {
  api.registerTool({
    name: 'media_analyze',
    description: 'Analyze media file tracks (video, audio, subtitles)',
    parameters: {
      /* JSON Schema */
    },
    execute: async (params) => {
      /* ... */
    }
  })
  // ... more tools
}
```

## Tool Anatomy

Every tool follows the same pattern:

```
Input (from agent)          Internal                    Output (to agent)
───────────────────    ──────────────────────    ─────────────────────────
JSON parameters   →    spawn binary            →  compact text summary
                       capture stdout/stderr
                       parse (JSON.parse, regex)
                       format summary
                       handle errors
```

### Output Contract

All tools return:

```typescript
{
  content: [{ type: 'text', text: string }]
}
```

The `text` field contains a human-readable summary. Examples:

**media_analyze** returns:

```
File: movie.mkv (4.2 GB)
Video: HEVC 1080p 23.976fps
Audio: [0] Russian DTS 5.1 (default) [1] English AC3 2.0
Subs:  [0] Russian SRT [1] English SRT
```

~150 bytes instead of ~70,000 bytes from raw ffprobe.

**media_remux** returns:

```
OK: output.mkv (3.8 GB) — kept: video, audio[0], subs[0,1]
```

**sonarr_lookup** returns:

```
Found: Breaking Bad (2008) — TVDB: 81189 — Status: Ended — 5 seasons
Already tracked: No
```

## Process Management

Tools that run long processes (mkvmerge, ffmpeg) need special handling:

1. **Spawn with timeout** — configurable per-tool, default 15 minutes
2. **Progress parsing** — mkvmerge outputs `Progress: XX%` to stdout. ffmpeg outputs frame/time to stderr. Parse these internally.
3. **Return on completion** — the tool blocks until the process finishes and returns the final result. No polling loops in the agent context.

This is the key architectural win: a media remux that previously required 20+ agent polling iterations (each re-sending 250K context) becomes a single tool call that returns when done.

## Tool Catalog

### Phase 1 — Media (current needs)

| Tool              | Wraps    | Input                               | Output                                |
| ----------------- | -------- | ----------------------------------- | ------------------------------------- |
| `media_analyze`   | ffprobe  | file path                           | track summary (codec, lang, channels) |
| `media_remux`     | mkvmerge | source, tracks to keep, destination | success/fail + output file size       |
| `media_transcode` | ffmpeg   | source, audio opts, destination     | success/fail + output file size       |
| `media_rename`    | mv       | source, destination                 | success/fail                          |

### Phase 2 — APIs

| Tool            | Wraps      | Input            | Output                           |
| --------------- | ---------- | ---------------- | -------------------------------- |
| `sonarr_lookup` | Sonarr API | show name        | title, TVDB ID, status, tracked? |
| `sonarr_add`    | Sonarr API | TVDB ID, options | success/fail                     |
| `radarr_lookup` | Radarr API | movie name       | title, TMDB ID, status, tracked? |
| `radarr_add`    | Radarr API | TMDB ID, options | success/fail                     |

### Future phases

Additional tools as new skills reveal `exec` bloat patterns.

## File Structure

```
src/
  index.ts                  # plugin manifest + tool registration
  tools/
    media-analyze.ts        # ffprobe wrapper → track summary
    media-remux.ts          # mkvmerge wrapper → remux + progress
    media-transcode.ts      # ffmpeg wrapper → audio transcode
    media-rename.ts         # mv with Plex naming
    sonarr.ts               # Sonarr API client
    radarr.ts               # Radarr API client (future)
  lib/
    runner.ts               # child_process spawn helper
    formatters.ts           # output formatters
    types.ts                # shared types
```

## Configuration

The plugin reads connection details (API keys, base URLs, paths) from the OpenClaw workspace's `TOOLS.md` or from environment variables passed via the plugin manifest. Exact mechanism TBD — depends on what the OpenClaw plugin API exposes for config.

## Error Handling

Tools never throw. Errors are returned as text:

```
ERROR: ffprobe failed (exit 1) — file not found: /path/to/missing.mkv
```

The agent sees this as a normal tool response and can decide what to do next.

## Testing Strategy

- **Unit tests:** mock child_process.spawn, verify parsing and formatting logic
- **Integration tests:** run against real binaries with test media files (small samples)
- **Output size tests:** assert that tool responses stay under token budget thresholds
