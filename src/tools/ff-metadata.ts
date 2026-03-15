import { run } from '../lib/runner.js'
import type { ToolResponse } from '../lib/types.js'
import { toolResult } from '../lib/types.js'

export interface FFMetadataParams {
  file: string
  output?: string
  set?: Record<string, string>
  remove?: string[]
  disposition?: Record<string, string>
}

const DEFAULT_TIMEOUT_MS = 60_000 // 1 minute — metadata ops are fast

export const ffMetadata = async (params: FFMetadataParams): Promise<ToolResponse> => {
  const { file, output, set, remove, disposition } = params

  if (!file) {
    return toolResult('ERROR: file parameter is required')
  }

  const hasSet = set && Object.keys(set).length > 0
  const hasRemove = remove && remove.length > 0
  const hasDisposition = disposition && Object.keys(disposition).length > 0

  if (!hasSet && !hasRemove && !hasDisposition) {
    return toolResult('ERROR: at least one of set, remove, or disposition is required')
  }

  // For in-place editing, we write to a temp file then would need to replace.
  // For safety, require explicit output path.
  const outputPath = output ?? file
  const isInPlace = outputPath === file

  if (isInPlace) {
    return toolResult(
      'ERROR: in-place metadata editing is not supported — provide an output path different from input'
    )
  }

  const args = ['-hide_banner', '-loglevel', 'error', '-y', '-i', file, '-c', 'copy']

  // Set metadata
  if (hasSet) {
    for (const [key, value] of Object.entries(set)) {
      // Keys like "s:a:0.language" become "-metadata:s:a:0 language=value"
      const dotIndex = key.indexOf('.')
      if (dotIndex !== -1) {
        const specifier = key.slice(0, dotIndex)
        const field = key.slice(dotIndex + 1)
        args.push(`-metadata:${specifier}`, `${field}=${value}`)
      } else {
        args.push('-metadata', `${key}=${value}`)
      }
    }
  }

  // Remove metadata
  if (hasRemove) {
    for (const key of remove) {
      args.push('-metadata', `${key}=`)
    }
  }

  // Disposition changes
  if (hasDisposition) {
    for (const [stream, value] of Object.entries(disposition)) {
      args.push(`-disposition:${stream}`, value)
    }
  }

  args.push(outputPath)

  const result = await run('ffmpeg', { args, timeoutMs: DEFAULT_TIMEOUT_MS })

  if (result.timedOut) {
    return toolResult('ERROR: ffmpeg timed out during metadata operation')
  }

  if (result.exitCode !== 0) {
    const errMsg = result.stderr.trim().split('\n').pop() ?? 'unknown error'
    return toolResult(`ERROR: ffmpeg metadata failed (exit ${result.exitCode}) — ${errMsg}`)
  }

  // Format confirmation
  const lines: string[] = []
  const outputName = outputPath.split('/').pop() ?? outputPath

  const changes: string[] = []
  if (hasSet) {
    changes.push(`${Object.keys(set).length} tags set`)
  }
  if (hasRemove) {
    changes.push(`${remove.length} tags removed`)
  }
  if (hasDisposition) {
    changes.push(`${Object.keys(disposition).length} dispositions`)
  }

  lines.push(`OK: ${outputName} — ${changes.join(', ')}`)

  if (hasSet) {
    for (const [key, value] of Object.entries(set)) {
      lines.push(`  Set: ${key}="${value}"`)
    }
  }
  if (hasRemove) {
    for (const key of remove) {
      lines.push(`  Remove: ${key}`)
    }
  }
  if (hasDisposition) {
    for (const [stream, value] of Object.entries(disposition)) {
      lines.push(`  Disposition: ${stream}→${value}`)
    }
  }

  return toolResult(lines.join('\n'))
}
