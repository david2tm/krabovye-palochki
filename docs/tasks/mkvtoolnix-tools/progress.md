# Progress: MKVToolNix Tool Family (`mkv_*`)

## 2026-03-15

- Researched MKVToolNix full capability set (mkvmerge, mkvinfo, mkvpropedit, mkvextract)
- Identified 5 tools that provide capabilities ff\_\* tools cannot
- Created comprehensive plan with tool designs and parameter schemas
- Implemented ALL 5 tools — Phases 1 through 5 complete
- 64 new tests, 237 total tests passing, full CI check green

### Implemented tools

| Tool           | Tests | What it does                                         |
| -------------- | ----- | ---------------------------------------------------- |
| `mkv_identify` | 15    | mkvmerge -J → compact MKV-native track summary       |
| `mkv_merge`    | 17    | MKV remux with track selection, properties, ordering |
| `mkv_split`    | 10    | Split by chapters, size, duration, timestamps, parts |
| `mkv_propedit` | 10    | In-place metadata/flag/chapter/tag editing           |
| `mkv_extract`  | 12    | Extract tracks, chapters, tags, attachments          |

### Status: ALL TOOLS COMPLETE
