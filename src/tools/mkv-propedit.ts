import { run } from '../lib/runner.js'
import { formatElapsed } from '../lib/progress.js'
import type { ToolResponse } from '../lib/types.js'
import { toolResult } from '../lib/types.js'

export interface TrackEdit {
  selector: string // e.g. 'a1', 'v1', 's2', 'track:3', '=uid'
  set?: Record<string, string>
  delete?: string[]
}

export interface MkvPropeditParams {
  file: string
  segment?: Record<string, string>
  tracks?: TrackEdit[]
  chapters?: string
  tags?: Record<string, string>
  add_track_stats?: boolean
  delete_track_stats?: boolean
}

const TIMEOUT_MS = 30_000 // in-place edits are fast

export const mkvPropedit = async (params: MkvPropeditParams): Promise<ToolResponse> => {
  const { file, segment, tracks, chapters, tags, add_track_stats, delete_track_stats } = params

  if (!file) {
    return toolResult('ERROR: file parameter is required')
  }

  const hasSegment = segment && Object.keys(segment).length > 0
  const hasTracks = tracks && tracks.length > 0
  const hasChapters = chapters !== undefined
  const hasTags = tags && Object.keys(tags).length > 0
  const hasStats = add_track_stats || delete_track_stats

  if (!hasSegment && !hasTracks && !hasChapters && !hasTags && !hasStats) {
    return toolResult('ERROR: at least one edit operation is required')
  }

  const args = [file]

  // Segment info edits
  if (hasSegment) {
    args.push('--edit', 'info')
    for (const [key, value] of Object.entries(segment)) {
      args.push('--set', `${key}=${value}`)
    }
  }

  // Track edits
  if (hasTracks) {
    for (const te of tracks) {
      args.push('--edit', `track:${te.selector}`)
      if (te.set) {
        for (const [key, value] of Object.entries(te.set)) {
          args.push('--set', `${key}=${value}`)
        }
      }
      if (te.delete) {
        for (const key of te.delete) {
          args.push('--delete', key)
        }
      }
    }
  }

  // Chapters
  if (hasChapters) {
    args.push('--chapters', chapters)
  }

  // Tags
  if (hasTags) {
    for (const [scope, value] of Object.entries(tags)) {
      args.push('--tags', `${scope}:${value}`)
    }
  }

  // Track statistics
  if (add_track_stats) {
    args.push('--add-track-statistics-tags')
  }
  if (delete_track_stats) {
    args.push('--delete-track-statistics-tags')
  }

  const result = await run('mkvpropedit', { args, timeoutMs: TIMEOUT_MS })

  if (result.timedOut) {
    return toolResult('ERROR: mkvpropedit timed out')
  }

  if (result.exitCode !== 0) {
    const errMsg =
      (result.stdout + '\n' + result.stderr).trim().split('\n').pop() ?? 'unknown error'
    return toolResult(`ERROR: mkvpropedit failed (exit ${result.exitCode}) — ${errMsg}`)
  }

  // Format confirmation
  const fileName = file.split('/').pop() ?? file
  const elapsed = formatElapsed(result.durationMs)
  const changes: string[] = []

  const lines: string[] = [`OK: ${fileName} — edited in-place (${elapsed})`]

  if (hasSegment) {
    for (const [key, value] of Object.entries(segment)) {
      changes.push(`  Segment: ${key}="${value}"`)
    }
  }
  if (hasTracks) {
    for (const te of tracks) {
      const ops: string[] = []
      if (te.set) {
        ops.push(...Object.entries(te.set).map(([k, v]) => `${k}=${v}`))
      }
      if (te.delete) {
        ops.push(...te.delete.map((k) => `delete ${k}`))
      }
      changes.push(`  Track ${te.selector}: ${ops.join(', ')}`)
    }
  }
  if (hasChapters) {
    changes.push(`  Chapters: ${chapters === '' ? 'deleted' : 'replaced'}`)
  }
  if (hasTags) {
    for (const [scope, value] of Object.entries(tags)) {
      changes.push(`  Tags ${scope}: ${value === '' ? 'deleted' : 'replaced'}`)
    }
  }
  if (add_track_stats) {
    changes.push('  Track statistics: added')
  }
  if (delete_track_stats) {
    changes.push('  Track statistics: deleted')
  }

  lines.push(...changes)
  return toolResult(lines.join('\n'))
}
