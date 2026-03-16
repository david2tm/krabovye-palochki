import { statSync } from 'node:fs'
import { run } from '../lib/runner.js'
import { formatElapsed, formatSize, parseProgress } from '../lib/progress.js'
import type { ToolResponse } from '../lib/types.js'
import { toolResult, validateExtraArgs } from '../lib/types.js'

export interface FFBitstreamParams {
  input: string
  output: string
  bsf_video?: string
  bsf_audio?: string
  map?: string[]
  extra?: string[]
  timeout_minutes?: number
}

const DEFAULT_TIMEOUT_MINUTES = 30

export const ffBitstream = async (params: FFBitstreamParams): Promise<ToolResponse> => {
  const {
    input,
    output,
    bsf_video,
    bsf_audio,
    map,
    extra,
    timeout_minutes = DEFAULT_TIMEOUT_MINUTES
  } = params

  if (!input) {
    return toolResult('ERROR: input parameter is required')
  }
  if (!output) {
    return toolResult('ERROR: output parameter is required')
  }
  if (!bsf_video && !bsf_audio) {
    return toolResult('ERROR: at least one of bsf_video or bsf_audio is required')
  }

  const args = ['-hide_banner', '-loglevel', 'error', '-progress', 'pipe:1', '-y', '-i', input]

  // Stream mapping
  if (map && map.length > 0) {
    for (const m of map) {
      args.push('-map', m)
    }
  }

  // Always stream copy — BSFs operate on the encoded bitstream
  args.push('-c', 'copy')

  // Bitstream filters
  if (bsf_video) {
    args.push('-bsf:v', bsf_video)
  }
  if (bsf_audio) {
    args.push('-bsf:a', bsf_audio)
  }

  // Extra flags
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

  if (result.timedOut) {
    return toolResult(`ERROR: ffmpeg timed out after ${formatElapsed(result.durationMs)}`)
  }

  if (result.exitCode !== 0) {
    const errMsg = result.stderr.trim().split('\n').pop() ?? 'unknown error'
    return toolResult(`ERROR: ffmpeg bitstream filter failed (exit ${result.exitCode}) — ${errMsg}`)
  }

  // Format result
  const outputName = output.split('/').pop() ?? output
  let outputSize = ''
  try {
    outputSize = ` (${formatSize(statSync(output).size)})`
  } catch {
    // ignore
  }

  const progress = parseProgress(result.stdout)
  const elapsed = formatElapsed(result.durationMs)
  const speedPart = progress?.speed && progress.speed !== 'N/A' ? ` (${progress.speed})` : ''

  const bsfParts: string[] = []
  if (bsf_video) {
    bsfParts.push(`bsf:v ${bsf_video}`)
  }
  if (bsf_audio) {
    bsfParts.push(`bsf:a ${bsf_audio}`)
  }

  return toolResult(
    `OK: ${outputName}${outputSize} — applied ${bsfParts.join(', ')} in ${elapsed}${speedPart}`
  )
}
