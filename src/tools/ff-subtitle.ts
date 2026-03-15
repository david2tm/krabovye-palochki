import { statSync } from 'node:fs'
import { run } from '../lib/runner.js'
import { formatSize } from '../lib/progress.js'
import type { ToolResponse } from '../lib/types.js'
import { toolResult } from '../lib/types.js'

export interface FFSubtitleParams {
  file: string
  operation: 'extract' | 'convert' | 'embed'
  stream?: number
  output: string
  subtitle_file?: string
  format?: string
}

const DEFAULT_TIMEOUT_MS = 120_000 // 2 minutes

export const ffSubtitle = async (params: FFSubtitleParams): Promise<ToolResponse> => {
  const { file, operation, stream = 0, output, subtitle_file, format } = params

  if (!file) {
    return toolResult('ERROR: file parameter is required')
  }
  if (!output) {
    return toolResult('ERROR: output parameter is required')
  }
  if (!operation) {
    return toolResult('ERROR: operation parameter is required. Valid: extract, convert, embed')
  }

  const args = ['-hide_banner', '-loglevel', 'error', '-y']

  switch (operation) {
    case 'extract':
      args.push('-i', file, '-map', `0:s:${stream}`, '-c:s', format ?? 'srt', output)
      break

    case 'convert':
      if (!format) {
        return toolResult('ERROR: format parameter is required for convert operation')
      }
      args.push('-i', file, '-c:s', format, output)
      break

    case 'embed':
      if (!subtitle_file) {
        return toolResult('ERROR: subtitle_file parameter is required for embed operation')
      }
      args.push('-i', file, '-i', subtitle_file, '-c', 'copy', '-c:s', format ?? 'srt', output)
      break

    default:
      return toolResult(
        `ERROR: unknown operation "${operation as string}". Valid: extract, convert, embed`
      )
  }

  const result = await run('ffmpeg', { args, timeoutMs: DEFAULT_TIMEOUT_MS })

  if (result.timedOut) {
    return toolResult('ERROR: ffmpeg timed out during subtitle operation')
  }

  if (result.exitCode !== 0) {
    const errMsg = result.stderr.trim().split('\n').pop() ?? 'unknown error'
    return toolResult(
      `ERROR: ffmpeg subtitle ${operation} failed (exit ${result.exitCode}) — ${errMsg}`
    )
  }

  // Get output file size
  let size = ''
  try {
    size = ` (${formatSize(statSync(output).size)})`
  } catch {
    // ignore
  }

  const outputName = output.split('/').pop() ?? output

  switch (operation) {
    case 'extract':
      return toolResult(`OK: extracted sub[${stream}] → ${outputName}${size}`)
    case 'convert':
      return toolResult(`OK: converted → ${outputName}${size}`)
    case 'embed':
      return toolResult(`OK: embedded subtitle → ${outputName}${size}`)
  }
}
