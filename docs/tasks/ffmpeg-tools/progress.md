# Progress: ffmpeg Tool Family (`ff_*`)

## 2026-03-15

- Researched ffmpeg full capability set (docs, wiki, community resources)
- Identified 9 tools + shared foundation across 3 tiers
- Decided on `ff_` prefix to avoid collision with mkvmerge `media_*` tools
- Created comprehensive plan with tool designs, parameter schemas, and example outputs
- Identified 3 companion skills to write after tools are stable
- Implemented ALL 9 tools + foundation — Phases 0 through 9 complete
- 173 tests passing, full CI check green (lint + format + build + test)

### Implemented tools

| Tool               | Tests | What it does                               |
| ------------------ | ----- | ------------------------------------------ |
| `ff_probe`         | 19    | ffprobe wrapper → compact track summary    |
| `ff_transcode`     | 21    | ffmpeg encode with progress tracking       |
| `ff_remux`         | 13    | ffmpeg stream copy / container change      |
| `ff_audio_analyze` | 26    | Loudness (LUFS), volume, silence detection |
| `ff_video_analyze` | 27    | Crop, interlace, black detection           |
| `ff_metadata`      | 10    | Tag/disposition editing without re-encode  |
| `ff_subtitle`      | 12    | Extract/convert/embed subtitles            |
| `ff_thumbnail`     | 10    | Frame extraction as image                  |
| `ff_bitstream`     | 11    | BSF ops (strip HD audio cores, etc.)       |
| Foundation         | 24    | Runner, progress parser, types, formatters |

### Status: ALL TOOLS COMPLETE

### Remaining work

- Skills: media-repack, media-inspect, subtitle-manage (markdown — write when tool surface is validated)
- Architecture doc updates to reflect `ff_*` naming
- Integration testing against real ffmpeg binary on QNAP
