# krobvye-palochki 🦀

Token-efficient custom tools for [OpenClaw](https://github.com/openclaw/openclaw).

## The Problem

OpenClaw's `exec` tool dumps raw command output into the LLM conversation context. A single `ffprobe` call returns ~70KB of JSON. In a media repack workflow with 60+ tool calls, each re-sending the full conversation, this balloons to 13M+ input tokens per session — blowing through TPM rate limits even on paid tiers.

## The Solution

Purpose-built OpenClaw plugin tools that:

- Run the same binaries (`ffprobe`, `mkvmerge`, `ffmpeg`, `curl`)
- Capture and parse stdout internally
- Return only a compact summary to the agent

**70,000 bytes → 150 bytes.** The agent gets what it needs. The context stays lean.

## Tools

### Media

| Tool              | Description                                               |
| ----------------- | --------------------------------------------------------- |
| `media_analyze`   | Analyze media tracks (video, audio, subs) — wraps ffprobe |
| `media_remux`     | Remux containers, select tracks — wraps mkvmerge          |
| `media_transcode` | Audio transcoding (e.g. DTS → AC3 stereo) — wraps ffmpeg  |
| `media_rename`    | Rename/move files with Plex-friendly naming               |

### APIs (planned)

| Tool            | Description                     |
| --------------- | ------------------------------- |
| `sonarr_lookup` | Search for TV shows in Sonarr   |
| `sonarr_add`    | Add shows to Sonarr monitoring  |
| `radarr_lookup` | Search for movies in Radarr     |
| `radarr_add`    | Add movies to Radarr monitoring |

## Installation

Copy or symlink the built plugin into your OpenClaw plugins directory and add it to `openclaw.json`:

```json
{
  "plugins": {
    "entries": {
      "krobvye-palochki": {
        "enabled": true,
        "path": "/path/to/krobvye-palochki/dist"
      }
    }
  }
}
```

## Development

```bash
npm install
npm run build
npm run test
npm run lint
```

## Requirements

Host binaries (must be installed in the OpenClaw container):

- `ffprobe` / `ffmpeg`
- `mkvmerge` (mkvtoolnix)
- `mediainfo`
- `jq`

## Name

krobvye-palochki (крабовые палочки) — "crab sticks". Cheap, versatile, gets the job done.

## License

MIT
