import { statSync } from 'node:fs'
import { run } from '../lib/runner.js'
import { formatMkvIdentify } from '../lib/formatters/mkv-identify.js'
import type { MkvIdentifyOutput } from '../lib/formatters/mkv-identify.js'
import type { ToolResponse } from '../lib/types.js'
import { toolResult } from '../lib/types.js'

export interface MkvIdentifyParams {
  file: string
}

const TIMEOUT_MS = 30_000

export const mkvIdentify = async (params: MkvIdentifyParams): Promise<ToolResponse> => {
  const { file } = params

  if (!file) {
    return toolResult('ERROR: file parameter is required')
  }

  const result = await run('mkvmerge', {
    args: ['-J', file],
    timeoutMs: TIMEOUT_MS
  })

  if (result.timedOut) {
    return toolResult('ERROR: mkvmerge identification timed out')
  }

  if (result.exitCode !== 0) {
    const errMsg = result.stderr.trim().split('\n').pop() ?? 'unknown error'
    return toolResult(`ERROR: mkvmerge identify failed (exit ${result.exitCode}) — ${errMsg}`)
  }

  let data: MkvIdentifyOutput
  try {
    data = JSON.parse(result.stdout) as MkvIdentifyOutput
  } catch {
    return toolResult('ERROR: mkvmerge returned invalid JSON')
  }

  let fileSize: number | undefined
  try {
    fileSize = statSync(file).size
  } catch {
    // ignore
  }

  return toolResult(formatMkvIdentify(data, fileSize))
}
