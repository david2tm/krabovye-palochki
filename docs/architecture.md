# Architecture

## Overview

krabovye-palochki is an OpenClaw plugin — a TypeScript module loaded in-process by the OpenClaw gateway via `jiti`. It registers custom tools that the LLM agent can call instead of the generic `exec` tool. Each tool wraps a CLI binary, parses its output internally, and returns a compact summary.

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
    name: 'ff_probe',
    description: 'Analyze media file tracks via ffprobe',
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

**ff_probe** returns:

```
File: movie.mkv (4.2 GB)
Video: HEVC 1080p 23.976fps
Audio: [0] Russian DTS 5.1 (default) [1] English AC3 2.0
Subs:  [0] Russian SRT [1] English SRT
```

~150 bytes instead of ~70,000 bytes from raw ffprobe.

**ff_remux** returns:

```
OK: output.mkv (3.8 GB) — copy/copy — 2m34s (12.5x)
```

**mkv_merge** returns:

```
OK: output.mkv (3.8 GB) — 2 video, 1 audio, 2 subs — 1m12s
```

## Process Management

Tools that run long processes (mkvmerge, ffmpeg) need special handling:

1. **Spawn with timeout** — configurable per-tool, default 15 minutes
2. **Progress parsing** — mkvmerge outputs `Progress: XX%` to stdout. ffmpeg outputs frame/time to stderr. Parse these internally.
3. **Return on completion** — the tool blocks until the process finishes and returns the final result. No polling loops in the agent context.

This is the key architectural win: a media remux that previously required 20+ agent polling iterations (each re-sending 250K context) becomes a single tool call that returns when done.

## Tool Catalog

### ff\_\* family (ffmpeg/ffprobe)

| Tool               | Wraps   | Purpose                                |
| ------------------ | ------- | -------------------------------------- |
| `ff_probe`         | ffprobe | analyze tracks (codec, lang, channels) |
| `ff_audio_analyze` | ffprobe | audio stream details (bitrate, layout) |
| `ff_video_analyze` | ffprobe | video stream details (HDR, levels)     |
| `ff_transcode`     | ffmpeg  | audio/video transcoding with progress  |
| `ff_remux`         | ffmpeg  | container remux (stream copy)          |
| `ff_bitstream`     | ffmpeg  | apply bitstream filters                |
| `ff_metadata`      | ffmpeg  | edit metadata tags and dispositions    |
| `ff_subtitle`      | ffmpeg  | extract/convert/embed subtitles        |
| `ff_thumbnail`     | ffmpeg  | extract thumbnail frames               |

### mkv\_\* family (MKVToolNix)

| Tool           | Wraps       | Purpose                          |
| -------------- | ----------- | -------------------------------- |
| `mkv_identify` | mkvmerge -J | identify container structure     |
| `mkv_merge`    | mkvmerge    | merge/remux with track selection |
| `mkv_split`    | mkvmerge    | split by chapters/size/time      |
| `mkv_extract`  | mkvextract  | extract tracks/chapters/tags     |
| `mkv_propedit` | mkvpropedit | in-place property editing        |

### Future — APIs

| Tool       | Wraps      | Purpose                    |
| ---------- | ---------- | -------------------------- |
| `sonarr_*` | Sonarr API | series lookup, add, manage |
| `radarr_*` | Radarr API | movie lookup, add, manage  |

## File Structure

```
src/
  index.ts                  # plugin manifest + tool registration
  tools/
    ff-probe.ts             # ffprobe → track summary
    ff-audio-analyze.ts     # ffprobe → audio stream details
    ff-video-analyze.ts     # ffprobe → video stream details
    ff-transcode.ts         # ffmpeg → transcode with progress
    ff-remux.ts             # ffmpeg → container remux
    ff-bitstream.ts         # ffmpeg → bitstream filters
    ff-metadata.ts          # ffmpeg → metadata editing
    ff-subtitle.ts          # ffmpeg → subtitle operations
    ff-thumbnail.ts         # ffmpeg → thumbnail extraction
    mkv-identify.ts         # mkvmerge -J → container info
    mkv-merge.ts            # mkvmerge → merge/remux
    mkv-split.ts            # mkvmerge → split
    mkv-extract.ts          # mkvextract → extract tracks/chapters
    mkv-propedit.ts         # mkvpropedit → in-place edits
  lib/
    runner.ts               # child_process spawn helper
    progress.ts             # progress parsing and formatting
    types.ts                # shared types
    formatters/
      probe.ts              # ffprobe output → compact summary
      audio-analyze.ts      # audio analysis formatter
      video-analyze.ts      # video analysis formatter
      transcode.ts          # transcode/remux result formatter
      mkv-identify.ts       # mkvmerge -J output formatter
      mkv-merge.ts          # mkvmerge result formatter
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
