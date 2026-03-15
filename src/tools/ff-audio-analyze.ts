import { run } from '../lib/runner.js'
import {
  formatLoudnorm,
  formatSilencedetect,
  formatVolumedetect,
  parseLoudnorm,
  parseSilencedetect,
  parseVolumedetect
} from '../lib/formatters/audio-analyze.js'
import type { ToolResponse } from '../lib/types.js'
import { toolResult } from '../lib/types.js'

export interface FFAudioAnalyzeParams {
  file: string
  stream?: number
  mode: 'loudness' | 'volume' | 'silence'
  silence_threshold?: string
  silence_duration?: number
}

const DEFAULT_TIMEOUT_MS = 600_000 // 10 minutes — analysis reads entire file

export const ffAudioAnalyze = async (params: FFAudioAnalyzeParams): Promise<ToolResponse> => {
  const { file, stream = 0, mode, silence_threshold = '-50dB', silence_duration = 2 } = params

  if (!file) {
    return toolResult('ERROR: file parameter is required')
  }
  if (!mode) {
    return toolResult('ERROR: mode parameter is required. Valid: loudness, volume, silence')
  }

  const args = ['-hide_banner', '-i', file, '-map', `0:a:${stream}`, '-vn']

  switch (mode) {
    case 'loudness':
      args.push('-af', 'loudnorm=print_format=json', '-f', 'null', '-')
      break
    case 'volume':
      args.push('-af', 'volumedetect', '-f', 'null', '-')
      break
    case 'silence':
      args.push(
        '-af',
        `silencedetect=noise=${silence_threshold}:d=${silence_duration}`,
        '-f',
        'null',
        '-'
      )
      break
    default:
      return toolResult(`ERROR: unknown mode "${mode as string}". Valid: loudness, volume, silence`)
  }

  const result = await run('ffmpeg', { args, timeoutMs: DEFAULT_TIMEOUT_MS })

  if (result.timedOut) {
    return toolResult(`ERROR: ffmpeg timed out during ${mode} analysis — file may be very large`)
  }

  if (result.exitCode !== 0) {
    const errMsg = result.stderr.trim().split('\n').pop() ?? 'unknown error'
    return toolResult(`ERROR: ffmpeg ${mode} analysis failed (exit ${result.exitCode}) — ${errMsg}`)
  }

  switch (mode) {
    case 'loudness': {
      const parsed = parseLoudnorm(result.stderr)
      if (!parsed) {
        return toolResult('ERROR: could not parse loudnorm output from ffmpeg')
      }
      return toolResult(formatLoudnorm(stream, parsed))
    }
    case 'volume': {
      const parsed = parseVolumedetect(result.stderr)
      if (!parsed) {
        return toolResult('ERROR: could not parse volumedetect output from ffmpeg')
      }
      return toolResult(formatVolumedetect(stream, parsed))
    }
    case 'silence': {
      const segments = parseSilencedetect(result.stderr)
      return toolResult(formatSilencedetect(stream, segments, silence_threshold, silence_duration))
    }
  }
}
