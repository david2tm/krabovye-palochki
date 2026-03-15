import { run } from '../lib/runner.js'
import {
  formatBlackdetect,
  formatCropdetect,
  formatIdet,
  parseBlackdetect,
  parseCropdetect,
  parseIdet
} from '../lib/formatters/video-analyze.js'
import type { ToolResponse } from '../lib/types.js'
import { toolResult } from '../lib/types.js'

export interface FFVideoAnalyzeParams {
  file: string
  mode: 'crop' | 'interlace' | 'black'
  duration?: number
  black_threshold?: number
  black_duration?: number
}

const DEFAULT_TIMEOUT_MS = 600_000 // 10 minutes

export const ffVideoAnalyze = async (params: FFVideoAnalyzeParams): Promise<ToolResponse> => {
  const { file, mode, duration = 120, black_threshold = 0.1, black_duration = 2 } = params

  if (!file) {
    return toolResult('ERROR: file parameter is required')
  }
  if (!mode) {
    return toolResult('ERROR: mode parameter is required. Valid: crop, interlace, black')
  }

  const args = ['-hide_banner', '-i', file, '-t', String(duration), '-an']

  switch (mode) {
    case 'crop':
      args.push('-vf', 'cropdetect=round=2', '-f', 'null', '-')
      break
    case 'interlace':
      args.push('-vf', 'idet', '-f', 'null', '-')
      break
    case 'black':
      args.push(
        '-vf',
        `blackdetect=d=${black_duration}:pix_th=${black_threshold}`,
        '-f',
        'null',
        '-'
      )
      break
    default:
      return toolResult(`ERROR: unknown mode "${mode as string}". Valid: crop, interlace, black`)
  }

  const result = await run('ffmpeg', { args, timeoutMs: DEFAULT_TIMEOUT_MS })

  if (result.timedOut) {
    return toolResult(`ERROR: ffmpeg timed out during ${mode} analysis`)
  }

  if (result.exitCode !== 0) {
    const errMsg = result.stderr.trim().split('\n').pop() ?? 'unknown error'
    return toolResult(`ERROR: ffmpeg ${mode} analysis failed (exit ${result.exitCode}) — ${errMsg}`)
  }

  switch (mode) {
    case 'crop': {
      const parsed = parseCropdetect(result.stderr)
      if (!parsed) {
        return toolResult('ERROR: could not detect crop values — video may not have letterboxing')
      }
      return toolResult(formatCropdetect(parsed))
    }
    case 'interlace': {
      const parsed = parseIdet(result.stderr)
      if (!parsed) {
        return toolResult('ERROR: could not parse interlace detection output')
      }
      return toolResult(formatIdet(parsed, duration))
    }
    case 'black': {
      const segments = parseBlackdetect(result.stderr)
      return toolResult(formatBlackdetect(segments, black_threshold, black_duration))
    }
  }
}
