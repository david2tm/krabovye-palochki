/**
 * OpenClaw tool response — the contract every tool must return.
 */
export interface ToolResponse {
  content: [{ type: 'text'; text: string }]
}

export const toolResult = (text: string): ToolResponse => ({
  content: [{ type: 'text', text }]
})

/**
 * Result from the spawn runner.
 */
export interface RunResult {
  stdout: string
  stderr: string
  exitCode: number | null
  signal: NodeJS.Signals | null
  timedOut: boolean
  durationMs: number
}

/**
 * Options for the spawn runner.
 */
export interface RunOptions {
  /** Arguments to pass to the binary */
  args: string[]
  /** Timeout in milliseconds. Default: 900_000 (15 min) */
  timeoutMs?: number
  /** Working directory */
  cwd?: string
  /** Environment variables (merged with process.env) */
  env?: Record<string, string>
}

/**
 * Flags that must not appear in user-supplied extra args or codec strings.
 * Defense-in-depth: the agent is the caller (trusted), but these flags could
 * let a misbehaving agent add extra input files or override the output format
 * in ways the tool doesn't expect.
 */
const BLOCKED_FLAGS = ['-i', '-y', '-n']

/**
 * Validate an extra-args array. Returns an error string if blocked flags
 * are found, or null if clean.
 */
export const validateExtraArgs = (extra: string[]): string | null => {
  for (const arg of extra) {
    if (BLOCKED_FLAGS.includes(arg)) {
      return `ERROR: flag "${arg}" is not allowed in extra args`
    }
  }
  return null
}

/**
 * ffprobe JSON output types — only the fields we actually use.
 */
export interface FFProbeFormat {
  filename: string
  format_name: string
  format_long_name: string
  duration: string
  size: string
  bit_rate: string
  tags?: Record<string, string>
}

export interface FFProbeStream {
  index: number
  codec_name: string
  codec_long_name?: string
  codec_type: 'video' | 'audio' | 'subtitle' | 'data' | 'attachment'
  profile?: string
  width?: number
  height?: number
  pix_fmt?: string
  r_frame_rate?: string
  avg_frame_rate?: string
  bit_rate?: string
  sample_rate?: string
  channels?: number
  channel_layout?: string
  disposition?: Record<string, number>
  tags?: Record<string, string>
}

export interface FFProbeChapter {
  id: number
  time_base: string
  start: number
  start_time: string
  end: number
  end_time: string
  tags?: Record<string, string>
}

export interface FFProbeOutput {
  format: FFProbeFormat
  streams: FFProbeStream[]
  chapters?: FFProbeChapter[]
}

/**
 * ffmpeg -progress pipe:1 key=value pairs.
 */
export interface FFProgress {
  frame: number
  fps: number
  bitrate: string
  totalSize: number
  outTimeUs: number
  speed: string
  progress: 'continue' | 'end'
}
