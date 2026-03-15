import { ffProbe } from './tools/ff-probe.js'
import type { FFProbeParams } from './tools/ff-probe.js'
import { ffTranscode } from './tools/ff-transcode.js'
import type { FFTranscodeParams } from './tools/ff-transcode.js'
import { ffRemux } from './tools/ff-remux.js'
import type { FFRemuxParams } from './tools/ff-remux.js'
import { ffAudioAnalyze } from './tools/ff-audio-analyze.js'
import type { FFAudioAnalyzeParams } from './tools/ff-audio-analyze.js'
import { ffVideoAnalyze } from './tools/ff-video-analyze.js'
import type { FFVideoAnalyzeParams } from './tools/ff-video-analyze.js'
import { ffMetadata } from './tools/ff-metadata.js'
import type { FFMetadataParams } from './tools/ff-metadata.js'
import { ffSubtitle } from './tools/ff-subtitle.js'
import type { FFSubtitleParams } from './tools/ff-subtitle.js'
import { ffThumbnail } from './tools/ff-thumbnail.js'
import type { FFThumbnailParams } from './tools/ff-thumbnail.js'
import { ffBitstream } from './tools/ff-bitstream.js'
import type { FFBitstreamParams } from './tools/ff-bitstream.js'

interface PluginTool {
  name: string
  description: string
  parameters: Record<string, unknown>
  execute: (
    params: Record<string, unknown>
  ) => Promise<{ content: [{ type: 'text'; text: string }] }>
}

interface OpenClawPluginAPI {
  registerTool: (tool: PluginTool) => void
}

export default function register(api: OpenClawPluginAPI) {
  api.registerTool({
    name: 'ff_probe',
    description:
      'Analyze a media file — returns compact summary of tracks (video, audio, subtitles), container format, duration, and chapters. Uses ffprobe.',
    parameters: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          description: 'Path to the media file'
        },
        sections: {
          type: 'array',
          items: { type: 'string', enum: ['format', 'streams', 'chapters'] },
          description: 'What to include in the output. Default: ["format", "streams"]'
        },
        stream_type: {
          type: 'string',
          enum: ['video', 'audio', 'subtitle'],
          description: 'Filter output to a specific stream type'
        }
      }
    },
    execute: (params) => ffProbe(params as unknown as FFProbeParams)
  })

  api.registerTool({
    name: 'ff_transcode',
    description:
      'Transcode a media file — re-encode video/audio with specified codecs and options. Returns compact status with output size and speed. Uses ffmpeg.',
    parameters: {
      type: 'object',
      required: ['input', 'output'],
      properties: {
        input: {
          type: 'string',
          description: 'Path to the source media file'
        },
        output: {
          type: 'string',
          description: 'Path for the output file'
        },
        video: {
          type: 'string',
          description:
            'Video codec and options, e.g. "libx264 -crf 18 -preset slow". Omit or "copy" to stream-copy video.'
        },
        audio: {
          type: 'string',
          description:
            'Audio codec and options, e.g. "aac -b:a 192k". Omit or "copy" to stream-copy audio.'
        },
        map: {
          type: 'array',
          items: { type: 'string' },
          description: 'Stream mapping, e.g. ["0:v:0", "0:a:0", "0:a:1"]. Default: all streams.'
        },
        filters_video: {
          type: 'string',
          description: 'Video filtergraph, e.g. "scale=1280:-1". Requires video re-encoding.'
        },
        filters_audio: {
          type: 'string',
          description: 'Audio filtergraph, e.g. "loudnorm=I=-16". Requires audio re-encoding.'
        },
        extra: {
          type: 'array',
          items: { type: 'string' },
          description: 'Additional ffmpeg flags, e.g. ["-movflags", "+faststart"]'
        },
        timeout_minutes: {
          type: 'number',
          description: 'Timeout in minutes. Default: 60'
        }
      }
    },
    execute: (params) => ffTranscode(params as unknown as FFTranscodeParams)
  })

  api.registerTool({
    name: 'ff_remux',
    description:
      'Remux a media file — change container format or select streams without re-encoding (stream copy). Much faster than transcoding. Uses ffmpeg.',
    parameters: {
      type: 'object',
      required: ['input', 'output'],
      properties: {
        input: {
          type: 'string',
          description: 'Path to the source media file'
        },
        output: {
          type: 'string',
          description: 'Path for the output file (extension determines container format)'
        },
        map: {
          type: 'array',
          items: { type: 'string' },
          description: 'Stream mapping, e.g. ["0:v:0", "0:a:0", "0:s:0"]. Default: all streams.'
        },
        copy_subs: {
          type: 'boolean',
          description:
            'Copy subtitle streams. Set to false when target container does not support them. Default: true'
        },
        extra: {
          type: 'array',
          items: { type: 'string' },
          description:
            'Additional ffmpeg flags, e.g. ["-movflags", "+faststart"] or bitstream filters'
        },
        timeout_minutes: {
          type: 'number',
          description: 'Timeout in minutes. Default: 30'
        }
      }
    },
    execute: (params) => ffRemux(params as unknown as FFRemuxParams)
  })

  api.registerTool({
    name: 'ff_audio_analyze',
    description:
      'Analyze audio properties of a media file — loudness (LUFS/dBTP), volume (mean/peak dB), or silence detection. Uses ffmpeg analysis filters.',
    parameters: {
      type: 'object',
      required: ['file', 'mode'],
      properties: {
        file: {
          type: 'string',
          description: 'Path to the media file'
        },
        stream: {
          type: 'number',
          description: 'Audio stream index (0-based). Default: 0'
        },
        mode: {
          type: 'string',
          enum: ['loudness', 'volume', 'silence'],
          description:
            'Analysis mode. "loudness": EBU R128 LUFS stats. "volume": mean/peak dB. "silence": detect silent segments.'
        },
        silence_threshold: {
          type: 'string',
          description: 'Silence detection threshold. Default: "-50dB"'
        },
        silence_duration: {
          type: 'number',
          description: 'Minimum silence duration in seconds. Default: 2'
        }
      }
    },
    execute: (params) => ffAudioAnalyze(params as unknown as FFAudioAnalyzeParams)
  })

  api.registerTool({
    name: 'ff_video_analyze',
    description:
      'Analyze video properties — crop detection (letterboxing), interlace detection (TFF/BFF/progressive), or black segment detection. Uses ffmpeg analysis filters.',
    parameters: {
      type: 'object',
      required: ['file', 'mode'],
      properties: {
        file: {
          type: 'string',
          description: 'Path to the media file'
        },
        mode: {
          type: 'string',
          enum: ['crop', 'interlace', 'black'],
          description:
            'Analysis mode. "crop": detect letterboxing. "interlace": detect TFF/BFF/progressive. "black": detect black segments.'
        },
        duration: {
          type: 'number',
          description: 'Seconds of video to analyze. Default: 120'
        },
        black_threshold: {
          type: 'number',
          description: 'Pixel brightness threshold for black detection (0-1). Default: 0.1'
        },
        black_duration: {
          type: 'number',
          description: 'Minimum black segment duration in seconds. Default: 2'
        }
      }
    },
    execute: (params) => ffVideoAnalyze(params as unknown as FFVideoAnalyzeParams)
  })

  api.registerTool({
    name: 'ff_metadata',
    description:
      'Edit metadata tags and stream disposition flags on a media file without re-encoding (stream copy). Uses ffmpeg.',
    parameters: {
      type: 'object',
      required: ['file', 'output'],
      properties: {
        file: {
          type: 'string',
          description: 'Path to the source media file'
        },
        output: {
          type: 'string',
          description: 'Path for the output file (must differ from input)'
        },
        set: {
          type: 'object',
          description:
            'Metadata to set. File-level: {"title": "My Movie"}. Per-stream: {"s:a:0.language": "eng"}'
        },
        remove: {
          type: 'array',
          items: { type: 'string' },
          description: 'Metadata keys to remove, e.g. ["comment", "encoder"]'
        },
        disposition: {
          type: 'object',
          description:
            'Disposition changes. Keys are stream specifiers, values are disposition flags. e.g. {"a:0": "default", "a:1": "0", "s:0": "forced"}'
        }
      }
    },
    execute: (params) => ffMetadata(params as unknown as FFMetadataParams)
  })

  api.registerTool({
    name: 'ff_subtitle',
    description:
      'Extract, convert, or embed subtitles. Extract pulls a subtitle stream from a media file. Convert changes subtitle format. Embed adds an external subtitle file into a media container. Uses ffmpeg.',
    parameters: {
      type: 'object',
      required: ['file', 'operation', 'output'],
      properties: {
        file: {
          type: 'string',
          description: 'Path to the source file'
        },
        operation: {
          type: 'string',
          enum: ['extract', 'convert', 'embed'],
          description: 'Operation to perform'
        },
        stream: {
          type: 'number',
          description: 'Subtitle stream index for extract (0-based). Default: 0'
        },
        output: {
          type: 'string',
          description: 'Path for the output file'
        },
        subtitle_file: {
          type: 'string',
          description: 'External subtitle file path (required for embed)'
        },
        format: {
          type: 'string',
          description:
            'Subtitle format: "srt", "ass", "webvtt", "mov_text". Required for convert, optional for extract/embed.'
        }
      }
    },
    execute: (params) => ffSubtitle(params as unknown as FFSubtitleParams)
  })

  api.registerTool({
    name: 'ff_thumbnail',
    description:
      'Extract a single frame from a video as an image (jpg/png). Can seek to a specific timestamp or use the thumbnail filter to pick the most representative frame. Uses ffmpeg.',
    parameters: {
      type: 'object',
      required: ['file', 'output'],
      properties: {
        file: {
          type: 'string',
          description: 'Path to the source video file'
        },
        output: {
          type: 'string',
          description: 'Path for the output image (.jpg or .png)'
        },
        timestamp: {
          type: 'string',
          description: 'Seek position, e.g. "00:05:00" or "300". Default: first frame.'
        },
        mode: {
          type: 'string',
          enum: ['single', 'representative'],
          description:
            '"single": extract frame at timestamp. "representative": use thumbnail filter to pick best frame from 300-frame window. Default: single'
        }
      }
    },
    execute: (params) => ffThumbnail(params as unknown as FFThumbnailParams)
  })

  api.registerTool({
    name: 'ff_bitstream',
    description:
      'Apply bitstream filters without re-encoding — e.g. strip DTS-HD to DTS core (dca_core), strip TrueHD Atmos (truehd_core), convert H.264 for TS containers (h264_mp4toannexb). Uses ffmpeg.',
    parameters: {
      type: 'object',
      required: ['input', 'output'],
      properties: {
        input: {
          type: 'string',
          description: 'Path to the source media file'
        },
        output: {
          type: 'string',
          description: 'Path for the output file'
        },
        bsf_video: {
          type: 'string',
          description: 'Video bitstream filter, e.g. "h264_mp4toannexb", "hevc_mp4toannexb"'
        },
        bsf_audio: {
          type: 'string',
          description: 'Audio bitstream filter, e.g. "dca_core", "truehd_core", "eac3_core"'
        },
        map: {
          type: 'array',
          items: { type: 'string' },
          description: 'Stream mapping. Default: all streams.'
        },
        extra: {
          type: 'array',
          items: { type: 'string' },
          description: 'Additional ffmpeg flags'
        },
        timeout_minutes: {
          type: 'number',
          description: 'Timeout in minutes. Default: 30'
        }
      }
    },
    execute: (params) => ffBitstream(params as unknown as FFBitstreamParams)
  })
}
