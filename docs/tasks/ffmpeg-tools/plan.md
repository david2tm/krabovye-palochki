# Task: ffmpeg Tool Family (`ff_*`)

## Context

The krabovye-palochki plugin needs token-efficient wrappers around ffmpeg/ffprobe. Raw `exec` calls to these binaries produce massive output (70KB+ for ffprobe, continuous stderr for ffmpeg) that bloats the LLM conversation context.

We're building a family of tools prefixed with `ff_` to clearly separate them from the mkvmerge-based `media_*` tools. Each tool wraps a specific ffmpeg capability, parses output internally, and returns a compact summary.

## Naming Convention

All ffmpeg/ffprobe tools use the `ff_` prefix. This avoids collision with mkvmerge-based tools (`media_remux` etc.) and makes the underlying binary obvious to the agent.

## Tool Catalog

### Tier 1 — Core (build first)

These are the tools used in nearly every media repack workflow.

| #   | Tool           | Binary  | What it does                             | Input                        | Output (~bytes)          |
| --- | -------------- | ------- | ---------------------------------------- | ---------------------------- | ------------------------ |
| 1   | `ff_probe`     | ffprobe | File analysis — tracks, format, chapters | file path, optional sections | ~150-300B track summary  |
| 2   | `ff_transcode` | ffmpeg  | Audio/video transcoding with progress    | source, codec opts, dest     | ~100B status + file size |
| 3   | `ff_remux`     | ffmpeg  | Stream copy / container change           | source, stream map, dest     | ~100B status + file size |

### Tier 2 — Analysis (build second)

Analysis tools that inform transcode/remux decisions. The agent uses these to decide _what_ to do before doing it.

| #   | Tool               | Binary | What it does                                         | Input                    | Output (~bytes)        |
| --- | ------------------ | ------ | ---------------------------------------------------- | ------------------------ | ---------------------- |
| 4   | `ff_audio_analyze` | ffmpeg | Loudness (LUFS), volume, silence detection           | file path, analysis mode | ~200B analysis results |
| 5   | `ff_video_analyze` | ffmpeg | Crop detection, interlace detection, black detection | file path, analysis mode | ~200B analysis results |

### Tier 3 — Operations (build third)

Targeted operations that complement the core workflow.

| #   | Tool           | Binary | What it does                                      | Input                      | Output (~bytes)     |
| --- | -------------- | ------ | ------------------------------------------------- | -------------------------- | ------------------- |
| 6   | `ff_metadata`  | ffmpeg | Edit tags and disposition flags (no re-encode)    | file path, metadata ops    | ~80B confirmation   |
| 7   | `ff_subtitle`  | ffmpeg | Extract, convert, or embed subtitles              | file path, operation, opts | ~80B confirmation   |
| 8   | `ff_thumbnail` | ffmpeg | Extract frame(s) as image                         | file path, timestamp/mode  | ~80B path to output |
| 9   | `ff_bitstream` | ffmpeg | Bitstream filter ops (strip HD audio cores, etc.) | file path, BSF, dest       | ~100B status        |

### Future / Maybe

| Tool        | What it does                     | Notes                                   |
| ----------- | -------------------------------- | --------------------------------------- |
| `ff_cut`    | Extract segment by timestamps    | Less common in repack workflows         |
| `ff_concat` | Join multiple files              | Rare in repack                          |
| `ff_hwinfo` | Report available HW acceleration | Utility — run once to know capabilities |

## Shared Foundation

All tools depend on common infrastructure built first:

| Component       | File                    | Purpose                                                         |
| --------------- | ----------------------- | --------------------------------------------------------------- |
| Types           | `src/lib/types.ts`      | `ToolResponse`, `FFProbeData`, stream types                     |
| Runner          | `src/lib/runner.ts`     | `spawn()` helper with timeout, stdout/stderr capture, exit code |
| Progress parser | `src/lib/progress.ts`   | Parse ffmpeg `-progress pipe:1` key=value output                |
| Formatters      | `src/lib/formatters.ts` | Compact summary builders per tool                               |

## Implementation Order

```
Phase 0: Foundation
  [x] src/lib/types.ts          — shared types
  [x] src/lib/runner.ts         — spawn helper with timeout + capture
  [x] src/lib/progress.ts       — ffmpeg progress parser
  [x] test/lib/runner.test.ts   — runner unit tests (6 tests)
  [x] test/lib/progress.test.ts — progress parser tests (18 tests)

Phase 1: ff_probe
  [x] src/tools/ff-probe.ts            — ffprobe wrapper
  [x] src/lib/formatters/probe.ts      — probe output formatter
  [x] test/tools/ff-probe.test.ts      — tool tests (9 tests)
  [x] test/lib/formatters/probe.test.ts — formatter tests (10 tests)
  [x] register in src/index.ts

Phase 2: ff_transcode
  [x] src/tools/ff-transcode.ts            — ffmpeg transcode wrapper
  [x] src/lib/formatters/transcode.ts      — transcode result formatter
  [x] test/tools/ff-transcode.test.ts      — tool tests (14 tests)
  [x] test/lib/formatters/transcode.test.ts — formatter tests (7 tests)
  [x] register in src/index.ts

Phase 3: ff_remux
  [x] src/tools/ff-remux.ts            — ffmpeg stream copy wrapper (reuses transcode formatter)
  [x] test/tools/ff-remux.test.ts      — tool tests (13 tests)
  [x] register in src/index.ts

Phase 4: ff_audio_analyze
  [x] src/tools/ff-audio-analyze.ts            — loudnorm/volume/silence
  [x] src/lib/formatters/audio-analyze.ts      — analysis formatter
  [x] test/tools/ff-audio-analyze.test.ts      — tool tests (12 tests)
  [x] test/lib/formatters/audio-analyze.test.ts — formatter tests (14 tests)
  [x] register in src/index.ts

Phase 5: ff_video_analyze
  [x] src/tools/ff-video-analyze.ts            — cropdetect/idet/blackdetect
  [x] src/lib/formatters/video-analyze.ts      — analysis formatter
  [x] test/tools/ff-video-analyze.test.ts      — tool tests (11 tests)
  [x] test/lib/formatters/video-analyze.test.ts — formatter tests (16 tests)
  [x] register in src/index.ts

Phase 6: ff_metadata
  [x] src/tools/ff-metadata.ts            — metadata/disposition editor (inline formatting)
  [x] test/tools/ff-metadata.test.ts      — tool tests (10 tests)
  [x] register in src/index.ts

Phase 7: ff_subtitle
  [x] src/tools/ff-subtitle.ts            — subtitle extract/convert/embed
  [x] test/tools/ff-subtitle.test.ts      — tool tests (12 tests)
  [x] register in src/index.ts

Phase 8: ff_thumbnail
  [x] src/tools/ff-thumbnail.ts           — frame extraction
  [x] test/tools/ff-thumbnail.test.ts     — tool tests (10 tests)
  [x] register in src/index.ts

Phase 9: ff_bitstream
  [x] src/tools/ff-bitstream.ts           — BSF operations (inline formatting)
  [x] test/tools/ff-bitstream.test.ts     — tool tests (11 tests)
  [x] register in src/index.ts

TOTAL: 173 tests across 15 test files, all passing.
```

## Tool Design Details

### ff_probe

**Parameters:**

```json
{
  "file": "string (required) — path to media file",
  "sections": "string[] (optional) — ['format', 'streams', 'chapters']. Default: ['format', 'streams']",
  "stream_type": "string (optional) — filter to 'video', 'audio', 'subtitle'"
}
```

**Internally runs:**

```bash
ffprobe -v quiet -print_format json -show_format -show_streams -show_chapters <file>
```

**Returns:**

```
File: movie.mkv (4.2 GB, 1h42m)
Container: matroska

Video:
  [0] HEVC Main10 1920x1080 23.976fps 8,431 kbps (default)

Audio:
  [0] DTS 5.1 48kHz "Russian" (default)
  [1] AC3 2.0 48kHz "English"

Subtitles:
  [0] subrip "Russian"
  [1] subrip "English"

Chapters: 12
```

### ff_transcode

**Parameters:**

```json
{
  "input": "string (required) — source file path",
  "output": "string (required) — destination file path",
  "video": "string (optional) — video codec + opts, e.g. 'libx264 -crf 18 -preset slow'. Omit or 'copy' to stream-copy",
  "audio": "string (optional) — audio codec + opts, e.g. 'aac -b:a 192k'. Omit or 'copy' to stream-copy",
  "map": "string[] (optional) — stream mapping, e.g. ['0:v:0', '0:a:0', '0:a:1']",
  "filters_video": "string (optional) — video filtergraph, e.g. 'scale=1280:-1'",
  "filters_audio": "string (optional) — audio filtergraph, e.g. 'loudnorm=I=-16'",
  "extra": "string[] (optional) — additional ffmpeg flags",
  "timeout_minutes": "number (optional) — default 60"
}
```

**Internally runs:**

```bash
ffmpeg -hide_banner -loglevel error -progress pipe:1 -i <input> [opts] <output>
```

**Returns:**

```
OK: output.mkv (3.8 GB) — 1h42m processed in 24m13s (4.2x speed)
Video: HEVC→HEVC (copy)  Audio: DTS→AAC 192k
```

### ff_remux

**Parameters:**

```json
{
  "input": "string (required) — source file path",
  "output": "string (required) — destination file path",
  "map": "string[] (optional) — stream mapping. Default: all streams",
  "extra": "string[] (optional) — additional flags (e.g. bitstream filters)",
  "timeout_minutes": "number (optional) — default 30"
}
```

**Internally runs:**

```bash
ffmpeg -hide_banner -loglevel error -progress pipe:1 -i <input> -c copy [-map ...] <output>
```

**Returns:**

```
OK: output.mp4 (4.1 GB) — remuxed in 47s
Streams: v:0(HEVC) a:0(DTS) a:1(AC3) s:0(srt) s:1(srt)
```

### ff_audio_analyze

**Parameters:**

```json
{
  "file": "string (required) — path to media file",
  "stream": "number (optional) — audio stream index, default 0",
  "mode": "string (required) — 'loudness' | 'volume' | 'silence'",
  "silence_threshold": "string (optional) — dB threshold for silence detection, default '-50dB'",
  "silence_duration": "number (optional) — minimum silence duration in seconds, default 2"
}
```

**Internally runs (per mode):**

- `loudness`: `ffmpeg -i <file> -map 0:a:<stream> -af loudnorm=print_format=json -f null -`
- `volume`: `ffmpeg -i <file> -map 0:a:<stream> -af volumedetect -f null -`
- `silence`: `ffmpeg -i <file> -map 0:a:<stream> -af silencedetect=noise=<thresh>:d=<dur> -f null -`

**Returns (loudness):**

```
Audio[0] loudness:
  Integrated: -24.1 LUFS
  True peak: -1.8 dBTP
  LRA: 7.2 LU
  Threshold: -34.2 LUFS
  Target offset: +8.1 LU
```

**Returns (silence):**

```
Audio[0] silence segments (>2s, <-50dB):
  00:00:00 — 00:00:03 (3.1s)
  00:45:12 — 00:45:15 (2.8s)
  01:42:01 — 01:42:08 (7.2s)
Total: 3 segments, 13.1s
```

### ff_video_analyze

**Parameters:**

```json
{
  "file": "string (required) — path to media file",
  "mode": "string (required) — 'crop' | 'interlace' | 'black'",
  "duration": "number (optional) — seconds to analyze, default 120",
  "black_threshold": "number (optional) — pixel threshold 0-1, default 0.1",
  "black_duration": "number (optional) — minimum black duration in seconds, default 2"
}
```

**Returns (crop):**

```
Detected crop: 1920:800:0:140 (2.40:1 letterboxed in 16:9)
Suggestion: -vf crop=1920:800:0:140
```

**Returns (interlace):**

```
Interlace detection (120s analyzed):
  TFF: 0.2%  BFF: 0.1%  Progressive: 98.4%  Undetermined: 1.3%
  Verdict: progressive
```

### ff_metadata

**Parameters:**

```json
{
  "file": "string (required) — path to media file",
  "output": "string (optional) — output path. If omitted, edits in-place (copy to temp, replace)",
  "set": "object (optional) — metadata to set: { 'title': 'My Movie', 's:a:0.language': 'eng' }",
  "remove": "string[] (optional) — metadata keys to remove",
  "disposition": "object (optional) — disposition changes: { 'a:0': 'default', 'a:1': '0', 's:0': 'forced' }"
}
```

**Returns:**

```
OK: movie.mkv — updated 2 tags, 1 disposition
  Set: title="My Movie", s:a:0.language="eng"
  Disposition: a:0→default
```

### ff_subtitle

**Parameters:**

```json
{
  "file": "string (required) — source file",
  "operation": "string (required) — 'extract' | 'convert' | 'embed'",
  "stream": "number (optional) — subtitle stream index for extract, default 0",
  "output": "string (required) — output file path",
  "subtitle_file": "string (optional) — external subtitle file for embed",
  "format": "string (optional) — target format for convert: 'srt', 'ass', 'vtt'"
}
```

**Returns (extract):**

```
OK: extracted sub[0] (subrip, "Russian") → /path/to/output.srt (42 KB)
```

### ff_thumbnail

**Parameters:**

```json
{
  "file": "string (required) — source video file",
  "output": "string (required) — output image path (.jpg/.png)",
  "timestamp": "string (optional) — seek position, e.g. '00:05:00'. Default: 10% into file",
  "mode": "string (optional) — 'single' (default) | 'representative' (thumbnail filter, picks best frame from 300-frame window)"
}
```

**Returns:**

```
OK: thumbnail → /path/to/thumb.jpg (48 KB, 1920x1080)
```

### ff_bitstream

**Parameters:**

```json
{
  "input": "string (required) — source file",
  "output": "string (required) — destination file",
  "bsf_video": "string (optional) — video bitstream filter",
  "bsf_audio": "string (optional) — audio bitstream filter",
  "map": "string[] (optional) — stream mapping",
  "extra": "string[] (optional) — additional flags"
}
```

**Returns:**

```
OK: output.mkv (3.2 GB) — applied bsf:a dca_core
  Audio[0]: DTS-HD MA → DTS Core (1.5 Mbps → 768 kbps)
```

## Skills (to write after tools are built)

Tools execute. Skills teach the agent WHEN to use them and in what order.

| Skill               | Orchestrates                                                         | Teaches                                                     |
| ------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------- |
| **media-repack**    | ff_probe → ff_audio_analyze → ff_transcode / ff_remux / ff_bitstream | Full repack workflow: probe, decide codec strategy, execute |
| **media-inspect**   | ff_probe → ff_audio_analyze → ff_video_analyze → ff_thumbnail        | Deep file inspection for quality assessment                 |
| **subtitle-manage** | ff_probe → ff_subtitle                                               | Extract, convert, or embed subtitles                        |

Skills are markdown files — we'll write them once the tool surface is stable.

## Architecture Decisions Needed

- **ADR-002:** `ff_` tool naming convention and relationship to `media_*` tools
- **ADR-003:** ffmpeg progress reporting strategy (`-progress pipe:1` vs stderr parsing)

## Risks

- **ffmpeg version differences:** QNAP may run older ffmpeg. Tool should detect version and degrade gracefully.
- **Long-running processes:** Transcoding can take hours. Timeout handling and gateway stability are critical.
- **Disk space:** Transcoding creates large temp files. Tools should not manage disk space but should report output size.

## Acceptance Criteria

Per tool:

- Returns compact output under 500 bytes for typical cases
- Handles errors gracefully (never throws, returns error text)
- Has unit tests for parsing/formatting logic
- Has output size assertions
- Registered in plugin entry point
