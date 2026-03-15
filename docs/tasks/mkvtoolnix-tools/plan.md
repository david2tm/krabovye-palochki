# Task: MKVToolNix Tool Family (`mkv_*`)

## Context

The ff\_\* tools cover ffmpeg/ffprobe capabilities. MKVToolNix provides Matroska-native operations that ffmpeg cannot do: in-place metadata editing, chapter-based splitting, BCP 47 language tags, MKV accessibility flags, and better Plex/player compatibility for MKV remuxing.

All MKVToolNix tools use the `mkv_` prefix, consistent with the `ff_` convention from ADR-002.

## Tool Catalog

| #   | Tool           | Binary           | What it does                                         | Input                      | Output (~bytes)    |
| --- | -------------- | ---------------- | ---------------------------------------------------- | -------------------------- | ------------------ |
| 1   | `mkv_identify` | mkvmerge -J      | MKV-native file identification                       | file path                  | ~200-400B summary  |
| 2   | `mkv_merge`    | mkvmerge         | Remux with track selection, properties, ordering     | source, tracks, opts, dest | ~100B status       |
| 3   | `mkv_split`    | mkvmerge --split | Split by chapters, size, duration, timestamps, parts | source, split mode, dest   | ~150B status       |
| 4   | `mkv_propedit` | mkvpropedit      | In-place metadata/flag/chapter/tag editing           | file, edit ops             | ~100B confirmation |
| 5   | `mkv_extract`  | mkvextract       | Extract tracks, chapters, tags, attachments          | file, mode, targets        | ~100B confirmation |

## Shared Infrastructure

Reuses the existing foundation from the ff\_\* task:

- `src/lib/runner.ts` — spawn helper
- `src/lib/types.ts` — ToolResponse, toolResult
- `src/lib/progress.ts` — formatSize, formatElapsed, formatDuration

New formatters go in `src/lib/formatters/mkv-*.ts`.

## Implementation Order

```
Phase 1: mkv_identify
  [ ] src/tools/mkv-identify.ts             — mkvmerge -J wrapper
  [ ] src/lib/formatters/mkv-identify.ts     — JSON → compact summary
  [ ] test/tools/mkv-identify.test.ts        — tool tests
  [ ] test/lib/formatters/mkv-identify.test.ts — formatter tests
  [ ] register in src/index.ts

Phase 2: mkv_merge
  [ ] src/tools/mkv-merge.ts                — mkvmerge remux wrapper
  [ ] src/lib/formatters/mkv-merge.ts        — progress/result formatter
  [ ] test/tools/mkv-merge.test.ts           — tool tests
  [ ] test/lib/formatters/mkv-merge.test.ts  — formatter tests
  [ ] register in src/index.ts

Phase 3: mkv_split
  [ ] src/tools/mkv-split.ts                — mkvmerge --split wrapper
  [ ] test/tools/mkv-split.test.ts           — tool tests
  [ ] register in src/index.ts

Phase 4: mkv_propedit
  [ ] src/tools/mkv-propedit.ts             — mkvpropedit wrapper
  [ ] test/tools/mkv-propedit.test.ts        — tool tests
  [ ] register in src/index.ts

Phase 5: mkv_extract
  [ ] src/tools/mkv-extract.ts              — mkvextract wrapper
  [ ] test/tools/mkv-extract.test.ts         — tool tests
  [ ] register in src/index.ts
```

## Tool Design Details

### mkv_identify

**Parameters:**

```json
{
  "file": "string (required) — path to media file"
}
```

**Internally runs:**

```bash
mkvmerge -J <file>
```

**Returns:**

```
File: movie.mkv (4.2 GB)
Container: Matroska v4
Duration: 01:42:00

Video:
  [0] HEVC Main10 1920x1080 23.976fps (default)

Audio:
  [1] DTS-HD MA 5.1 48kHz "Russian" (default)
  [2] AC-3 2.0 48kHz "English"

Subtitles:
  [3] SubRip "Russian" (default, forced)
  [4] SubRip "English"

Attachments: 3 (fonts)
Chapters: 12
```

### mkv_merge

**Parameters:**

```json
{
  "input": "string (required) — source file path",
  "output": "string (required) — destination file path",
  "video_tracks": "string (optional) — track selection, e.g. '0,1' or '!2'. Default: all",
  "audio_tracks": "string (optional) — track selection",
  "subtitle_tracks": "string (optional) — track selection",
  "no_attachments": "boolean (optional) — drop all attachments. Default: false",
  "no_chapters": "boolean (optional) — drop chapters. Default: false",
  "track_properties": "object[] (optional) — per-track overrides: [{track: 0, language: 'eng', name: 'English', default: true}]",
  "track_order": "string (optional) — explicit ordering, e.g. '0:0,0:2,0:1'",
  "title": "string (optional) — segment title",
  "extra": "string[] (optional) — additional mkvmerge flags",
  "timeout_minutes": "number (optional) — default 30"
}
```

**Internally runs:**

```bash
mkvmerge -o <output> [track selection] [track properties] [flags] <input>
```

**Returns:**

```
OK: output.mkv (3.8 GB) — muxed in 47s
Tracks: v:0(HEVC) a:1(DTS) s:3(SRT) s:4(SRT)
```

### mkv_split

**Parameters:**

```json
{
  "input": "string (required) — source file path",
  "output": "string (required) — output pattern (e.g. '/tmp/part-%03d.mkv')",
  "mode": "string (required) — 'chapters' | 'size' | 'duration' | 'timestamps' | 'parts'",
  "value": "string (optional) — mode-specific: 'all' for chapters, '700m' for size, '3600s' for duration, '00:45:00,01:20:00' for timestamps, '00:01:00-00:05:00' for parts",
  "no_attachments": "boolean (optional) — drop attachments from splits",
  "extra": "string[] (optional) — additional flags",
  "timeout_minutes": "number (optional) — default 60"
}
```

**Returns:**

```
OK: split into 12 files
  part-001.mkv (380 MB, 00:00:00–00:08:32)
  part-002.mkv (420 MB, 00:08:32–00:16:45)
  ... (10 more)
```

### mkv_propedit

**Parameters:**

```json
{
  "file": "string (required) — path to MKV file (edited in-place)",
  "segment": "object (optional) — segment info edits: {title: 'My Movie'}",
  "tracks": "object[] (optional) — per-track edits: [{selector: 'a1', set: {language: 'eng', name: 'English', flag_default: 1}}]",
  "chapters": "string (optional) — path to chapters XML file, or '' to delete",
  "tags": "object (optional) — tag operations: {global: 'file.xml'} or {all: ''} to delete",
  "attachments": "object (optional) — {add: [{file: 'font.ttf', mime: 'font/sfnt'}], delete: [1]}"
}
```

**Returns:**

```
OK: movie.mkv — edited in-place (2ms)
  Segment: title="My Movie"
  Track a1: language=eng, name="English", flag_default=1
  Chapters: replaced (12 entries)
```

### mkv_extract

**Parameters:**

```json
{
  "file": "string (required) — source MKV file",
  "mode": "string (required) — 'tracks' | 'chapters' | 'tags' | 'attachments'",
  "targets": "object[] (required for tracks/attachments) — [{id: 0, output: '/tmp/video.h265'}]",
  "output": "string (optional, for chapters/tags) — output file path",
  "simple": "boolean (optional) — use simple chapter format instead of XML. Default: false"
}
```

**Returns (chapters):**

```
OK: extracted 12 chapters → /tmp/chapters.xml (2.1 KB)
```

**Returns (tracks):**

```
OK: extracted 2 tracks
  [0] HEVC → /tmp/video.h265 (3.8 GB)
  [1] DTS → /tmp/audio.dts (410 MB)
```

## Acceptance Criteria

Per tool:

- Returns compact output under 500 bytes for typical cases
- Handles errors gracefully (never throws, returns error text)
- Has unit tests for parsing/formatting logic
- Has output size assertions
- Registered in plugin entry point
