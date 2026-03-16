import { run } from '../lib/runner.js'
import { formatMkvmergeError } from '../lib/formatters/mkv-merge.js'
import { formatElapsed } from '../lib/progress.js'
import type { ToolResponse } from '../lib/types.js'
import { toolResult, validateExtraArgs } from '../lib/types.js'

export interface MkvSplitParams {
  input: string
  output: string
  mode: 'chapters' | 'size' | 'duration' | 'timestamps' | 'parts'
  value?: string
  no_attachments?: boolean
  extra?: string[]
  timeout_minutes?: number
}

const DEFAULT_TIMEOUT_MINUTES = 60

export const mkvSplit = async (params: MkvSplitParams): Promise<ToolResponse> => {
  const {
    input,
    output,
    mode,
    value,
    no_attachments = false,
    extra,
    timeout_minutes = DEFAULT_TIMEOUT_MINUTES
  } = params

  if (!input) {
    return toolResult('ERROR: input parameter is required')
  }
  if (!output) {
    return toolResult('ERROR: output parameter is required')
  }
  if (!mode) {
    return toolResult(
      'ERROR: mode parameter is required. Valid: chapters, size, duration, timestamps, parts'
    )
  }

  const args = ['-o', output]

  // Build split argument
  switch (mode) {
    case 'chapters':
      args.push('--split', `chapters:${value ?? 'all'}`)
      break
    case 'size':
      if (!value) {
        return toolResult('ERROR: value is required for size mode (e.g. "700m", "4g")')
      }
      args.push('--split', `size:${value}`)
      break
    case 'duration':
      if (!value) {
        return toolResult('ERROR: value is required for duration mode (e.g. "3600s", "01:00:00")')
      }
      args.push('--split', `duration:${value}`)
      break
    case 'timestamps':
      if (!value) {
        return toolResult('ERROR: value is required for timestamps mode (e.g. "00:45:00,01:20:00")')
      }
      args.push('--split', `timestamps:${value}`)
      break
    case 'parts':
      if (!value) {
        return toolResult(
          'ERROR: value is required for parts mode (e.g. "00:01:00-00:05:00,00:10:00-00:15:00")'
        )
      }
      args.push('--split', `parts:${value}`)
      break
    default:
      return toolResult(
        `ERROR: unknown mode "${mode as string}". Valid: chapters, size, duration, timestamps, parts`
      )
  }

  if (no_attachments) {
    args.push('-M')
  }

  if (extra && extra.length > 0) {
    const err = validateExtraArgs(extra)
    if (err) {
      return toolResult(err)
    }
    args.push(...extra)
  }

  args.push(input)

  const timeoutMs = timeout_minutes * 60 * 1000
  const result = await run('mkvmerge', { args, timeoutMs })

  if (result.timedOut || (result.exitCode !== null && result.exitCode >= 2)) {
    return toolResult(formatMkvmergeError(result))
  }

  // Count output files from mkvmerge stdout
  const fileCount = (result.stdout.match(/Progress: 100%/g) ?? []).length || 1
  const elapsed = formatElapsed(result.durationMs)
  const outputName = output.split('/').pop() ?? output

  return toolResult(`OK: split into ${fileCount} file(s) from ${outputName} in ${elapsed}`)
}
