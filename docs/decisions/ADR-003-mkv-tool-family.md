# ADR-003: `mkv_*` Tool Family for MKVToolNix

**Date:** 2026-03-15
**Status:** accepted

## Context

The `ff_*` tools wrap ffmpeg/ffprobe. MKVToolNix provides Matroska-native capabilities that ffmpeg lacks: in-place metadata editing (mkvpropedit), chapter-based splitting, IETF BCP 47 language tags, MKV accessibility flags, and better player compatibility for MKV containers.

We need to decide which MKVToolNix binaries to wrap and how they relate to the existing `ff_*` tools.

## Decision

Create a `mkv_*` tool family wrapping 4 MKVToolNix binaries:

- `mkv_identify` — mkvmerge -J (MKV-native probe)
- `mkv_merge` — mkvmerge (MKV remux with track selection/properties)
- `mkv_split` — mkvmerge --split (chapter/size/duration splitting)
- `mkv_propedit` — mkvpropedit (in-place metadata editing)
- `mkv_extract` — mkvextract (chapter/tag/track/attachment extraction)

Skip mkvinfo — `mkv_identify` (mkvmerge -J) covers identification needs.

### Relationship to ff\_\* tools

There is intentional overlap between `mkv_merge`/`ff_remux` and `mkv_identify`/`ff_probe`. The skill layer (not the tools) teaches the agent when to use which:

- Use `mkv_merge` when output is MKV and you need MKV-specific features (language tags, accessibility flags, track ordering, better compatibility).
- Use `ff_remux` for non-MKV containers or simple container changes.
- Use `mkv_identify` when you need MKV-specific details (attachment list, BCP 47 tags, MKV flags).
- Use `ff_probe` for general-purpose probing of any format.
- Use `mkv_propedit` to edit MKV metadata without remuxing (the unique capability).

## Alternatives Considered

- **Merge into ff\_\* family:** Rejected — different binaries with different capabilities. Mixing would make tool descriptions confusing.
- **Use `media_*` prefix:** Rejected per ADR-002 — prefix should indicate the binary family.

## Consequences

- Clear binary-to-prefix mapping: `ff_` = ffmpeg, `mkv_` = MKVToolNix.
- Some overlap in remux/probe capabilities — resolved at the skill layer.
- Agent has the right tool for each job rather than forcing everything through one binary.
