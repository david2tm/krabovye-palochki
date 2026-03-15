import { statSync } from 'node:fs'
import { run } from '../lib/runner.js'
import { formatSize } from '../lib/progress.js'
import type { ToolResponse } from '../lib/types.js'
import { toolResult } from '../lib/types.js'

export interface FFThumbnailParams {
  file: string
  output: string
  timestamp?: string
  mode?: 'single' | 'representative'
}

const DEFAULT_TIMEOUT_MS = 60_000 // 1 minute

export const ffThumbnail = async (params: FFThumbnailParams): Promise<ToolResponse> => {
  const { file, output, timestamp, mode = 'single' } = params

  if (!file) {
    return toolResult('ERROR: file parameter is required')
  }
  if (!output) {
    return toolResult('ERROR: output parameter is required')
  }

  const args = ['-hide_banner', '-loglevel', 'error', '-y']

  if (mode === 'representative') {
    // thumbnail filter picks best frame from 300-frame window
    args.push('-i', file, '-vf', 'thumbnail=300', '-frames:v', '1', output)
  } else {
    // Single frame at timestamp
    if (timestamp) {
      args.push('-ss', timestamp)
    }
    args.push('-i', file, '-frames:v', '1', output)
  }

  const result = await run('ffmpeg', { args, timeoutMs: DEFAULT_TIMEOUT_MS })

  if (result.timedOut) {
    return toolResult('ERROR: ffmpeg timed out during thumbnail extraction')
  }

  if (result.exitCode !== 0) {
    const errMsg = result.stderr.trim().split('\n').pop() ?? 'unknown error'
    return toolResult(`ERROR: ffmpeg thumbnail failed (exit ${result.exitCode}) — ${errMsg}`)
  }

  // Get output info
  let size = ''
  try {
    size = ` (${formatSize(statSync(output).size)})`
  } catch {
    // ignore
  }

  const outputName = output.split('/').pop() ?? output
  const modeLabel = mode === 'representative' ? ' (representative)' : ''
  return toolResult(`OK: thumbnail${modeLabel} → ${outputName}${size}`)
}
