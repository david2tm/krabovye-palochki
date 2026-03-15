import { run } from '../lib/runner.js'
import { formatProbe } from '../lib/formatters/probe.js'
import type { FFProbeOutput, ToolResponse } from '../lib/types.js'
import { toolResult } from '../lib/types.js'

export interface FFProbeParams {
  file: string
  sections?: string[]
  stream_type?: 'video' | 'audio' | 'subtitle'
}

const FFPROBE_TIMEOUT_MS = 30_000 // 30 seconds — probing should be fast

export const ffProbe = async (params: FFProbeParams): Promise<ToolResponse> => {
  const { file, sections = ['format', 'streams'], stream_type } = params

  if (!file) {
    return toolResult('ERROR: file parameter is required')
  }

  const args = ['-v', 'quiet', '-print_format', 'json']

  for (const section of sections) {
    switch (section) {
      case 'format':
        args.push('-show_format')
        break
      case 'streams':
        args.push('-show_streams')
        break
      case 'chapters':
        args.push('-show_chapters')
        break
      default:
        return toolResult(`ERROR: unknown section "${section}". Valid: format, streams, chapters`)
    }
  }

  if (stream_type) {
    const typeMap = { video: 'v', audio: 'a', subtitle: 's' } as const
    const code = typeMap[stream_type]
    if (!code) {
      return toolResult(
        `ERROR: unknown stream_type "${stream_type}". Valid: video, audio, subtitle`
      )
    }
    args.push('-select_streams', code)
  }

  args.push(file)

  const result = await run('ffprobe', {
    args,
    timeoutMs: FFPROBE_TIMEOUT_MS
  })

  if (result.timedOut) {
    return toolResult(
      `ERROR: ffprobe timed out after ${FFPROBE_TIMEOUT_MS / 1000}s — file may be on slow storage or very large`
    )
  }

  if (result.exitCode !== 0) {
    const errMsg = result.stderr.trim().split('\n').pop() ?? 'unknown error'
    return toolResult(`ERROR: ffprobe failed (exit ${result.exitCode}) — ${errMsg}`)
  }

  let data: FFProbeOutput
  try {
    data = JSON.parse(result.stdout) as FFProbeOutput
  } catch {
    return toolResult('ERROR: ffprobe returned invalid JSON')
  }

  if (!data.format && !data.streams) {
    return toolResult('ERROR: ffprobe returned empty data — file may not be a media file')
  }

  // Provide sensible defaults if sections were omitted
  if (!data.format) {
    data.format = {
      filename: file,
      format_name: 'unknown',
      format_long_name: 'unknown',
      duration: '0',
      size: '0',
      bit_rate: '0'
    }
  }
  if (!data.streams) {
    data.streams = []
  }

  return toolResult(formatProbe(data, stream_type))
}
