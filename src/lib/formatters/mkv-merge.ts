import { formatElapsed, formatSize } from '../progress.js'
import type { RunResult } from '../types.js'
import { statSync } from 'node:fs'

/**
 * Parse mkvmerge progress output.
 * mkvmerge outputs "Progress: XX%" lines to stdout.
 */
export const parseMkvmergeProgress = (stdout: string): number | null => {
  const matches = stdout.match(/Progress:\s*(\d+)%/g)
  if (!matches || matches.length === 0) {
    return null
  }
  const last = matches[matches.length - 1]!
  const pctMatch = last.match(/(\d+)/)
  return pctMatch ? Number(pctMatch[1]) : null
}

/**
 * Format a successful mkvmerge result.
 */
export const formatMkvmergeResult = (result: RunResult, outputPath: string): string => {
  const outputName = outputPath.split('/').pop() ?? outputPath
  const elapsed = formatElapsed(result.durationMs)

  let size = ''
  try {
    size = ` (${formatSize(statSync(outputPath).size)})`
  } catch {
    // ignore
  }

  return `OK: ${outputName}${size} — muxed in ${elapsed}`
}

/**
 * Format a mkvmerge error.
 */
export const formatMkvmergeError = (result: RunResult): string => {
  if (result.timedOut) {
    return `ERROR: mkvmerge timed out after ${formatElapsed(result.durationMs)}`
  }
  // mkvmerge outputs errors to stdout, warnings to stdout, actual errors sometimes to stderr
  const allOutput = (result.stdout + '\n' + result.stderr).trim()
  const lines = allOutput.split('\n')
  const errLine =
    lines.findLast((l) => l.startsWith('Error:') || l.startsWith('error:')) ??
    lines.findLast((l) => l.length > 0 && !l.startsWith('Progress:')) ??
    'unknown error'
  return `ERROR: mkvmerge failed (exit ${result.exitCode}) — ${errLine}`
}
