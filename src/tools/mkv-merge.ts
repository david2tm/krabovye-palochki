import { run } from '../lib/runner.js'
import { formatMkvmergeResult, formatMkvmergeError } from '../lib/formatters/mkv-merge.js'
import type { ToolResponse } from '../lib/types.js'
import { toolResult, validateExtraArgs } from '../lib/types.js'

export interface TrackProperty {
  track: number
  language?: string
  name?: string
  default?: boolean
  forced?: boolean
  hearing_impaired?: boolean
  commentary?: boolean
}

export interface MkvMergeParams {
  input: string
  output: string
  video_tracks?: string
  audio_tracks?: string
  subtitle_tracks?: string
  no_attachments?: boolean
  no_chapters?: boolean
  track_properties?: TrackProperty[]
  track_order?: string
  title?: string
  extra?: string[]
  timeout_minutes?: number
}

const DEFAULT_TIMEOUT_MINUTES = 30

export const mkvMerge = async (params: MkvMergeParams): Promise<ToolResponse> => {
  const {
    input,
    output,
    video_tracks,
    audio_tracks,
    subtitle_tracks,
    no_attachments = false,
    no_chapters = false,
    track_properties,
    track_order,
    title,
    extra,
    timeout_minutes = DEFAULT_TIMEOUT_MINUTES
  } = params

  if (!input) {
    return toolResult('ERROR: input parameter is required')
  }
  if (!output) {
    return toolResult('ERROR: output parameter is required')
  }

  const args = ['-o', output]

  // Title
  if (title !== undefined) {
    args.push('--title', title)
  }

  // Track selection
  if (video_tracks) {
    args.push('-d', video_tracks)
  }
  if (audio_tracks) {
    args.push('-a', audio_tracks)
  }
  if (subtitle_tracks) {
    args.push('-s', subtitle_tracks)
  }

  // Drop flags
  if (no_attachments) {
    args.push('-M')
  }
  if (no_chapters) {
    args.push('--no-chapters')
  }

  // Track properties
  if (track_properties) {
    for (const tp of track_properties) {
      if (tp.language) {
        args.push('--language', `${tp.track}:${tp.language}`)
      }
      if (tp.name !== undefined) {
        args.push('--track-name', `${tp.track}:${tp.name}`)
      }
      if (tp.default !== undefined) {
        args.push('--default-track-flag', `${tp.track}:${tp.default ? '1' : '0'}`)
      }
      if (tp.forced !== undefined) {
        args.push('--forced-display-flag', `${tp.track}:${tp.forced ? '1' : '0'}`)
      }
      if (tp.hearing_impaired !== undefined) {
        args.push('--hearing-impaired-flag', `${tp.track}:${tp.hearing_impaired ? '1' : '0'}`)
      }
      if (tp.commentary !== undefined) {
        args.push('--commentary-flag', `${tp.track}:${tp.commentary ? '1' : '0'}`)
      }
    }
  }

  // Track order
  if (track_order) {
    args.push('--track-order', track_order)
  }

  // Extra flags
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

  // mkvmerge: exit 0 = success, exit 1 = warnings, exit 2 = error
  if (result.timedOut || (result.exitCode !== null && result.exitCode >= 2)) {
    return toolResult(formatMkvmergeError(result))
  }

  return toolResult(formatMkvmergeResult(result, output))
}
