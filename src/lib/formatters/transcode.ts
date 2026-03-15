import { formatElapsed, formatSize, parseProgress } from '../progress.js'
import type { RunResult } from '../types.js'
import { statSync } from 'node:fs'

export interface TranscodeContext {
  input: string
  output: string
  videoCodec: string
  audioCodec: string
}

/**
 * Format a successful transcode result into a compact summary.
 */
export const formatTranscode = (result: RunResult, ctx: TranscodeContext): string => {
  const lines: string[] = []
  const outputName = ctx.output.split('/').pop() ?? ctx.output

  // Try to get output file size
  let outputSize = 0
  try {
    outputSize = statSync(ctx.output).size
  } catch {
    // File may not exist if we're in tests
  }

  // Parse progress for duration/speed info
  const progress = parseProgress(result.stdout)
  const duration = progress?.outTimeUs ? formatDurationHuman(progress.outTimeUs) : null
  const elapsed = formatElapsed(result.durationMs)
  const speed = progress?.speed ?? null

  const sizePart = outputSize > 0 ? ` (${formatSize(outputSize)})` : ''
  const timePart = duration
    ? ` — ${duration} processed in ${elapsed}`
    : ` — completed in ${elapsed}`
  const speedPart = speed && speed !== 'N/A' ? ` (${speed})` : ''

  lines.push(`OK: ${outputName}${sizePart}${timePart}${speedPart}`)
  lines.push(`Video: ${ctx.videoCodec}  Audio: ${ctx.audioCodec}`)

  return lines.join('\n')
}

/**
 * Format a failed transcode into a compact error.
 */
export const formatTranscodeError = (result: RunResult): string => {
  if (result.timedOut) {
    return `ERROR: ffmpeg timed out after ${formatElapsed(result.durationMs)}`
  }
  // Extract last meaningful line from stderr
  const lines = result.stderr.trim().split('\n')
  const errLine = lines.findLast((l) => l.length > 0) ?? 'unknown error'
  return `ERROR: ffmpeg failed (exit ${result.exitCode}) — ${errLine}`
}

const formatDurationHuman = (us: number): string => {
  const totalSeconds = Math.floor(us / 1_000_000)
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  if (h > 0) {
    return `${h}h${m > 0 ? `${String(m).padStart(2, '0')}m` : ''}`
  }
  if (m > 0) {
    return `${m}m${s > 0 ? `${String(s).padStart(2, '0')}s` : ''}`
  }
  return `${s}s`
}
