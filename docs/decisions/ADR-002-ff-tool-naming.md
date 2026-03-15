# ADR-002: `ff_` Tool Naming Convention

**Date:** 2026-03-15
**Status:** accepted

## Context

The plugin wraps multiple CLI binaries (ffmpeg, ffprobe, mkvmerge, mediainfo). The original architecture doc used `media_` as the prefix for all tools (e.g., `media_analyze`, `media_remux`, `media_transcode`). However, both ffmpeg and mkvmerge can remux — creating a naming collision for `media_remux`.

More broadly, the agent benefits from knowing which binary backs each tool. Different binaries have different strengths: mkvmerge is the gold standard for MKV operations, ffmpeg covers everything else.

## Decision

Namespace tools by binary family:

- **`ff_*`** — all ffmpeg/ffprobe tools (`ff_probe`, `ff_transcode`, `ff_remux`, `ff_audio_analyze`, etc.)
- **`media_*`** — reserved for mkvmerge-based tools (`media_remux`) and binary-agnostic operations (`media_rename`)
- Future binary families get their own prefix (e.g., `mkv_*` for mkvmerge if we expand)

The prefix tells the agent exactly which binary it's talking to, avoiding confusion when both ffmpeg and mkvmerge can perform similar operations (like remuxing).

## Alternatives Considered

- **Keep `media_` for everything:** Simpler naming but creates collisions (`media_remux` — which binary?). The agent can't tell from the name.
- **`ffmpeg_` / `ffprobe_` full prefix:** Too verbose. `ffmpeg_audio_analyze` is 22 chars. Tool names should be concise.
- **No prefix, unique names:** e.g., `probe`, `transcode`, `remux_ff`, `remux_mkv`. Inconsistent, harder to discover.

## Consequences

- Clear tool discovery: the agent can see all ffmpeg tools by prefix.
- No naming collisions between binary families.
- Slightly less "clean" than a uniform `media_` prefix, but more informative and scalable.
- Skill files reference tools by full name (`ff_probe`, not `probe`), making the binary dependency explicit.
