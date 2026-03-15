import { statSync } from 'node:fs'
import { run } from '../lib/runner.js'
import { formatSize } from '../lib/progress.js'
import type { ToolResponse } from '../lib/types.js'
import { toolResult } from '../lib/types.js'

export interface ExtractTarget {
  id: number
  output: string
}

export interface MkvExtractParams {
  file: string
  mode: 'tracks' | 'chapters' | 'tags' | 'attachments'
  targets?: ExtractTarget[]
  output?: string
  simple?: boolean
}

const TIMEOUT_MS = 300_000 // 5 minutes — track extraction can be slow

export const mkvExtract = async (params: MkvExtractParams): Promise<ToolResponse> => {
  const { file, mode, targets, output, simple = false } = params

  if (!file) {
    return toolResult('ERROR: file parameter is required')
  }
  if (!mode) {
    return toolResult(
      'ERROR: mode parameter is required. Valid: tracks, chapters, tags, attachments'
    )
  }

  const args = [file]

  switch (mode) {
    case 'tracks': {
      if (!targets || targets.length === 0) {
        return toolResult('ERROR: targets parameter is required for tracks mode')
      }
      args.push('tracks')
      for (const t of targets) {
        args.push(`${t.id}:${t.output}`)
      }
      break
    }
    case 'chapters': {
      if (!output) {
        return toolResult('ERROR: output parameter is required for chapters mode')
      }
      args.push('chapters')
      if (simple) {
        args.push('-s')
      }
      args.push(output)
      break
    }
    case 'tags': {
      if (!output) {
        return toolResult('ERROR: output parameter is required for tags mode')
      }
      args.push('tags')
      args.push(output)
      break
    }
    case 'attachments': {
      if (!targets || targets.length === 0) {
        return toolResult('ERROR: targets parameter is required for attachments mode')
      }
      args.push('attachments')
      for (const t of targets) {
        args.push(`${t.id}:${t.output}`)
      }
      break
    }
    default:
      return toolResult(
        `ERROR: unknown mode "${mode as string}". Valid: tracks, chapters, tags, attachments`
      )
  }

  const result = await run('mkvextract', { args, timeoutMs: TIMEOUT_MS })

  if (result.timedOut) {
    return toolResult('ERROR: mkvextract timed out')
  }

  if (result.exitCode !== 0) {
    const errMsg =
      (result.stdout + '\n' + result.stderr).trim().split('\n').pop() ?? 'unknown error'
    return toolResult(`ERROR: mkvextract failed (exit ${result.exitCode}) — ${errMsg}`)
  }

  // Format confirmation based on mode
  switch (mode) {
    case 'tracks': {
      const lines = [`OK: extracted ${targets!.length} track(s)`]
      for (const t of targets!) {
        const name = t.output.split('/').pop() ?? t.output
        let size = ''
        try {
          size = ` (${formatSize(statSync(t.output).size)})`
        } catch {
          // ignore
        }
        lines.push(`  [${t.id}] → ${name}${size}`)
      }
      return toolResult(lines.join('\n'))
    }
    case 'chapters': {
      const name = output!.split('/').pop() ?? output!
      let size = ''
      try {
        size = ` (${formatSize(statSync(output!).size)})`
      } catch {
        // ignore
      }
      return toolResult(`OK: extracted chapters → ${name}${size}`)
    }
    case 'tags': {
      const name = output!.split('/').pop() ?? output!
      let size = ''
      try {
        size = ` (${formatSize(statSync(output!).size)})`
      } catch {
        // ignore
      }
      return toolResult(`OK: extracted tags → ${name}${size}`)
    }
    case 'attachments': {
      const lines = [`OK: extracted ${targets!.length} attachment(s)`]
      for (const t of targets!) {
        const name = t.output.split('/').pop() ?? t.output
        let size = ''
        try {
          size = ` (${formatSize(statSync(t.output).size)})`
        } catch {
          // ignore
        }
        lines.push(`  [${t.id}] → ${name}${size}`)
      }
      return toolResult(lines.join('\n'))
    }
  }
}
