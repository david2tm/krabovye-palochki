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
import { mkvIdentify } from './tools/mkv-identify.js'
import type { MkvIdentifyParams } from './tools/mkv-identify.js'
import { mkvMerge } from './tools/mkv-merge.js'
import type { MkvMergeParams } from './tools/mkv-merge.js'
import { mkvSplit } from './tools/mkv-split.js'
import type { MkvSplitParams } from './tools/mkv-split.js'
import { mkvPropedit } from './tools/mkv-propedit.js'
import type { MkvPropeditParams } from './tools/mkv-propedit.js'
import { mkvExtract } from './tools/mkv-extract.js'
import type { MkvExtractParams } from './tools/mkv-extract.js'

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

  // --- MKVToolNix tools ---

  api.registerTool({
    name: 'mkv_identify',
    description:
      'Identify a media file using mkvmerge — returns MKV-native track info including BCP 47 language tags, accessibility flags, attachments, and chapters.',
    parameters: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          description: 'Path to the media file'
        }
      }
    },
    execute: (params) => mkvIdentify(params as unknown as MkvIdentifyParams)
  })

  api.registerTool({
    name: 'mkv_merge',
    description:
      'Remux into MKV with track selection (by ID or language, with ! inversion), track property editing (language, name, flags), and reordering. The gold standard for MKV output. Uses mkvmerge.',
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
          description: 'Path for the output MKV file'
        },
        video_tracks: {
          type: 'string',
          description: 'Video track selection by ID. e.g. "0,1" or "!2" (all except 2)'
        },
        audio_tracks: {
          type: 'string',
          description: 'Audio track selection by ID'
        },
        subtitle_tracks: {
          type: 'string',
          description: 'Subtitle track selection by ID'
        },
        no_attachments: {
          type: 'boolean',
          description: 'Drop all attachments. Default: false'
        },
        no_chapters: {
          type: 'boolean',
          description: 'Drop chapters. Default: false'
        },
        track_properties: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              track: { type: 'number', description: 'Track ID' },
              language: { type: 'string', description: 'BCP 47 language tag' },
              name: { type: 'string', description: 'Track name' },
              default: { type: 'boolean' },
              forced: { type: 'boolean' },
              hearing_impaired: { type: 'boolean' },
              commentary: { type: 'boolean' }
            }
          },
          description: 'Per-track property overrides'
        },
        track_order: {
          type: 'string',
          description: 'Explicit track ordering, e.g. "0:0,0:2,0:1"'
        },
        title: {
          type: 'string',
          description: 'Segment title'
        },
        extra: {
          type: 'array',
          items: { type: 'string' },
          description: 'Additional mkvmerge flags'
        },
        timeout_minutes: {
          type: 'number',
          description: 'Timeout in minutes. Default: 30'
        }
      }
    },
    execute: (params) => mkvMerge(params as unknown as MkvMergeParams)
  })

  api.registerTool({
    name: 'mkv_split',
    description:
      'Split an MKV file by chapters, size, duration, timestamps, or parts. Chapter splitting and frame-accurate parts extraction are unique to mkvmerge. Uses mkvmerge --split.',
    parameters: {
      type: 'object',
      required: ['input', 'output', 'mode'],
      properties: {
        input: {
          type: 'string',
          description: 'Path to the source MKV file'
        },
        output: {
          type: 'string',
          description: 'Output pattern, e.g. "/tmp/part-%03d.mkv"'
        },
        mode: {
          type: 'string',
          enum: ['chapters', 'size', 'duration', 'timestamps', 'parts'],
          description: 'Split mode'
        },
        value: {
          type: 'string',
          description:
            'Mode-specific value. chapters: "all" (default) or "1,3,5". size: "700m". duration: "3600s". timestamps: "00:45:00,01:20:00". parts: "00:01:00-00:05:00".'
        },
        no_attachments: {
          type: 'boolean',
          description: 'Drop attachments from split files. Default: false'
        },
        extra: {
          type: 'array',
          items: { type: 'string' },
          description: 'Additional mkvmerge flags'
        },
        timeout_minutes: {
          type: 'number',
          description: 'Timeout in minutes. Default: 60'
        }
      }
    },
    execute: (params) => mkvSplit(params as unknown as MkvSplitParams)
  })

  api.registerTool({
    name: 'mkv_propedit',
    description:
      'Edit MKV file properties IN-PLACE without remuxing — milliseconds even on 50GB files. Set/delete track properties (language, name, flags), segment info, chapters, tags, and track statistics. Uses mkvpropedit.',
    parameters: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          description: 'Path to the MKV file (will be modified in-place)'
        },
        segment: {
          type: 'object',
          description: 'Segment info edits, e.g. {"title": "My Movie"}'
        },
        tracks: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              selector: {
                type: 'string',
                description:
                  'Track selector: "a1" (1st audio), "v1" (1st video), "s2" (2nd subtitle), or track number'
              },
              set: {
                type: 'object',
                description: 'Properties to set, e.g. {"language": "eng", "flag-default": "1"}'
              },
              delete: {
                type: 'array',
                items: { type: 'string' },
                description: 'Properties to delete'
              }
            }
          },
          description: 'Per-track property edits'
        },
        chapters: {
          type: 'string',
          description: 'Path to chapters XML file, or empty string to delete chapters'
        },
        tags: {
          type: 'object',
          description: 'Tag operations: {"global": "file.xml"} or {"all": ""} to delete'
        },
        add_track_stats: {
          type: 'boolean',
          description: 'Calculate and add track statistics tags'
        },
        delete_track_stats: {
          type: 'boolean',
          description: 'Remove track statistics tags'
        }
      }
    },
    execute: (params) => mkvPropedit(params as unknown as MkvPropeditParams)
  })

  api.registerTool({
    name: 'mkv_extract',
    description:
      'Extract components from an MKV file — tracks (as native codec files), chapters (XML), tags (XML), or attachments (fonts, images). Uses mkvextract.',
    parameters: {
      type: 'object',
      required: ['file', 'mode'],
      properties: {
        file: {
          type: 'string',
          description: 'Path to the source MKV file'
        },
        mode: {
          type: 'string',
          enum: ['tracks', 'chapters', 'tags', 'attachments'],
          description: 'Extraction mode'
        },
        targets: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'number', description: 'Track or attachment ID' },
              output: { type: 'string', description: 'Output file path' }
            }
          },
          description: 'Extraction targets (required for tracks and attachments modes)'
        },
        output: {
          type: 'string',
          description: 'Output file path (required for chapters and tags modes)'
        },
        simple: {
          type: 'boolean',
          description: 'Use simple chapter format instead of XML. Default: false'
        }
      }
    },
    execute: (params) => mkvExtract(params as unknown as MkvExtractParams)
  })
}
