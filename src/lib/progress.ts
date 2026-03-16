import type { FFProgress } from './types.js'

/**
 * Parse ffmpeg's -progress pipe:1 output into structured data.
 *
 * ffmpeg emits key=value pairs separated by newlines, with each
 * progress update terminated by "progress=continue" or "progress=end".
 *
 * We parse the LAST complete block to get final status.
 */
export const parseProgress = (raw: string): FFProgress | null => {
  // Find all progress=continue/end markers and extract the block before each
  const marker = /^progress=(continue|end)$/gm
  let lastBlock: string | undefined
  let lastStatus: 'continue' | 'end' | undefined
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = marker.exec(raw)) !== null) {
    const block = raw.slice(lastIndex, match.index)
    if (block.trim()) {
      lastBlock = block
      lastStatus = match[1] as 'continue' | 'end'
    }
    lastIndex = match.index + match[0].length + 1
  }

  if (!lastBlock || !lastStatus) {
    return null
  }
  return parseBlock(lastBlock, lastStatus)
}

const parseBlock = (block: string, progress: 'continue' | 'end'): FFProgress => {
  const kv = new Map<string, string>()
  for (const line of block.split('\n')) {
    const eq = line.indexOf('=')
    if (eq === -1) {
      continue
    }
    kv.set(line.slice(0, eq).trim(), line.slice(eq + 1).trim())
  }

  return {
    frame: int(kv.get('frame')),
    fps: float(kv.get('fps')),
    bitrate: kv.get('bitrate') ?? 'N/A',
    totalSize: int(kv.get('total_size')),
    outTimeUs: int(kv.get('out_time_us')),
    speed: kv.get('speed') ?? 'N/A',
    progress
  }
}

const int = (v: string | undefined): number => (v ? Number.parseInt(v, 10) || 0 : 0)

const float = (v: string | undefined): number => (v ? Number.parseFloat(v) || 0 : 0)

/**
 * Format microseconds to HH:MM:SS.
 */
export const formatDuration = (us: number): string => {
  return formatTimestamp(us / 1_000_000)
}

/**
 * Format seconds to HH:MM:SS.
 */
export const formatTimestamp = (seconds: number): string => {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/**
 * Format bytes to human-readable size.
 */
export const formatSize = (bytes: number): string => {
  if (bytes < 1024) {
    return `${bytes} B`
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

/**
 * Format milliseconds to human-readable duration.
 */
export const formatElapsed = (ms: number): string => {
  const seconds = Math.floor(ms / 1000)
  if (seconds < 60) {
    return `${seconds}s`
  }
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  if (m < 60) {
    return `${m}m${s > 0 ? `${String(s).padStart(2, '0')}s` : ''}`
  }
  const h = Math.floor(m / 60)
  const rm = m % 60
  return `${h}h${rm > 0 ? `${String(rm).padStart(2, '0')}m` : ''}`
}
