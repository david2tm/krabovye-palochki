import { run } from '../lib/runner.js'
import { formatTranscode, formatTranscodeError } from '../lib/formatters/transcode.js'
import type { ToolResponse } from '../lib/types.js'
import { toolResult, validateExtraArgs } from '../lib/types.js'

export interface FFTranscodeParams {
  input: string
  output: string
  video?: string
  audio?: string
  map?: string[]
  filters_video?: string
  filters_audio?: string
  extra?: string[]
  timeout_minutes?: number
}

const DEFAULT_TIMEOUT_MINUTES = 60

export const ffTranscode = async (params: FFTranscodeParams): Promise<ToolResponse> => {
  const {
    input,
    output,
    video,
    audio,
    map,
    filters_video,
    filters_audio,
    extra,
    timeout_minutes = DEFAULT_TIMEOUT_MINUTES
  } = params

  if (!input) {
    return toolResult('ERROR: input parameter is required')
  }
  if (!output) {
    return toolResult('ERROR: output parameter is required')
  }

  const args = ['-hide_banner', '-loglevel', 'error', '-progress', 'pipe:1', '-y', '-i', input]

  // Stream mapping
  if (map && map.length > 0) {
    for (const m of map) {
      args.push('-map', m)
    }
  }

  // Video codec
  const videoCodec = video ?? 'copy'
  if (videoCodec === 'copy') {
    args.push('-c:v', 'copy')
  } else {
    const videoParts = videoCodec.split(/\s+/)
    args.push('-c:v', ...videoParts)
  }

  // Video filters
  if (filters_video) {
    if (videoCodec === 'copy') {
      return toolResult(
        'ERROR: cannot apply video filters with video codec "copy" — re-encoding is required'
      )
    }
    args.push('-vf', filters_video)
  }

  // Audio codec
  const audioCodec = audio ?? 'copy'
  if (audioCodec === 'copy') {
    args.push('-c:a', 'copy')
  } else {
    const audioParts = audioCodec.split(/\s+/)
    args.push('-c:a', ...audioParts)
  }

  // Audio filters
  if (filters_audio) {
    if (audioCodec === 'copy') {
      return toolResult(
        'ERROR: cannot apply audio filters with audio codec "copy" — re-encoding is required'
      )
    }
    args.push('-af', filters_audio)
  }

  // Extra flags
  if (extra && extra.length > 0) {
    const err = validateExtraArgs(extra)
    if (err) {
      return toolResult(err)
    }
    args.push(...extra)
  }

  args.push(output)

  const timeoutMs = timeout_minutes * 60 * 1000

  const result = await run('ffmpeg', { args, timeoutMs })

  if (result.timedOut || result.exitCode !== 0) {
    return toolResult(formatTranscodeError(result))
  }

  return toolResult(
    formatTranscode(result, {
      input,
      output,
      videoCodec: videoCodec === 'copy' ? 'copy' : (videoCodec.split(/\s+/)[0] ?? videoCodec),
      audioCodec: audioCodec === 'copy' ? 'copy' : (audioCodec.split(/\s+/)[0] ?? audioCodec)
    })
  )
}
