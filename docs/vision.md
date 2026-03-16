# Vision

## Purpose

krabovye-palochki ("crab sticks") is an OpenClaw plugin that provides **token-efficient custom tools** for the C3PO agent running on David's QNAP NAS.

The problem it solves: OpenClaw's built-in `exec` tool dumps raw command output into the LLM conversation context. A single `ffprobe` call produces ~70KB of JSON that gets re-sent with every subsequent API call, burning through TPM limits and inflating costs. Multiply by a media repack workflow with dozens of tool calls, and a simple task can consume 13M+ tokens in a session.

krabovye-palochki replaces `exec` for specific domains with purpose-built tools that:

1. Run the same binaries (ffmpeg, mkvmerge, mediainfo, curl)
2. Capture and parse stdout internally
3. Return only a compact, structured summary to the agent

**The agent gets the information it needs. The conversation stays lean.**

## Scope

Tools for domains where raw CLI output is large and wasteful:

- **Media analysis** — ffprobe/mediainfo wrappers that return track summaries, not raw JSON
- **Media remuxing** — mkvmerge wrapper that reports progress and result, not stream logs
- **Media transcoding** — ffmpeg wrapper for audio conversion with progress tracking
- **API clients** — Sonarr/Radarr wrappers that return structured results, not raw API responses
- **Future** — any domain where C3PO's skills currently use `exec` and produce bloated output

## Principles

1. **Token budget is the primary constraint.** Every tool is designed output-first: what's the minimum the agent needs to see?
2. **Don't break the gateway.** Tools run in-process. They must be robust, non-blocking, and handle errors gracefully.
3. **Replace exec, don't wrap it.** Tools call binaries directly via `child_process`, not through OpenClaw's exec tool.
4. **One tool per concern.** `ff_probe` analyzes. `ff_remux` remuxes. `mkv_merge` merges. Granular tools, no facades.
5. **Skills teach, tools execute.** The brain-farts and media-repack SKILL.md files teach C3PO _when_ to use these tools. The tools handle the _how_.

## Non-Goals

- Not a general-purpose exec replacement. Only covers domains where output size is a known problem.
- Not a media processing framework. The tools are thin wrappers, not a media pipeline.
- Not portable to other OpenClaw setups (yet). Hardcoded for David's NAS paths and services. Generalization is future work.
