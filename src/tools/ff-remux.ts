import { run } from '../lib/runner.js'
import { formatTranscode, formatTranscodeError } from '../lib/formatters/transcode.js'
import type { ToolResponse } from '../lib/types.js'
import { toolResult, validateExtraArgs } from '../lib/types.js'

export interface FFRemuxParams {
  input: string
  output: string
  map?: string[]
  copy_subs?: boolean
  extra?: string[]
  timeout_minutes?: number
}

const DEFAULT_TIMEOUT_MINUTES = 30

export const ffRemux = async (params: FFRemuxParams): Promise<ToolResponse> => {
  const {
    input,
    output,
    map,
    copy_subs = true,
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

  // Always stream-copy everything
  args.push('-c', 'copy')

  // Subtitle handling — some containers (mp4) don't support all subtitle codecs
  if (!copy_subs) {
    args.push('-sn')
  }

  // Extra flags (e.g. bitstream filters)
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
      videoCodec: 'copy',
      audioCodec: 'copy'
    })
  )
}
