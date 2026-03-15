import { describe, expect, it } from 'vitest'
import { formatTranscode, formatTranscodeError } from '../../../src/lib/formatters/transcode.js'
import type { RunResult } from '../../../src/lib/types.js'

const progressOutput = (overrides?: Record<string, string>): string => {
  const defaults: Record<string, string> = {
    frame: '146400',
    fps: '48.5',
    bitrate: '5000.0kbits/s',
    total_size: '4080000000',
    out_time_us: '6100000000',
    speed: '2.0x'
  }
  const merged = { ...defaults, ...overrides }
  const lines = Object.entries(merged).map(([k, v]) => `${k}=${v}`)
  lines.push('progress=end')
  return lines.join('\n') + '\n'
}

const makeResult = (overrides?: Partial<RunResult>): RunResult => ({
  stdout: progressOutput(),
  stderr: '',
  exitCode: 0,
  signal: null,
  timedOut: false,
  durationMs: 1_453_000, // ~24m13s
  ...overrides
})

const ctx = {
  input: '/media/movies/movie.mkv',
  output: '/media/movies/output.mkv',
  videoCodec: 'copy',
  audioCodec: 'aac'
}

describe('formatTranscode', () => {
  it('formats a successful transcode', () => {
    const result = formatTranscode(makeResult(), ctx)

    expect(result).toContain('OK: output.mkv')
    expect(result).toContain('1h41m')
    expect(result).toContain('24m')
    expect(result).toContain('2.0x')
    expect(result).toContain('Video: copy')
    expect(result).toContain('Audio: aac')
  })

  it('stays under 200 bytes', () => {
    const result = formatTranscode(makeResult(), ctx)
    expect(result.length).toBeLessThan(200)
  })

  it('handles missing progress gracefully', () => {
    const result = formatTranscode(makeResult({ stdout: '' }), ctx)
    expect(result).toContain('OK: output.mkv')
    expect(result).toContain('completed in')
  })

  it('handles zero-speed progress', () => {
    const result = formatTranscode(makeResult({ stdout: progressOutput({ speed: 'N/A' }) }), ctx)
    expect(result).not.toContain('(N/A)')
  })
})

describe('formatTranscodeError', () => {
  it('formats timeout error', () => {
    const result = formatTranscodeError(makeResult({ timedOut: true, durationMs: 3_600_000 }))
    expect(result).toContain('ERROR')
    expect(result).toContain('timed out')
    expect(result).toContain('1h')
  })

  it('formats exit code error with stderr', () => {
    const result = formatTranscodeError(
      makeResult({
        exitCode: 1,
        stderr: 'Some warning\nConversion failed!'
      })
    )
    expect(result).toContain('ERROR')
    expect(result).toContain('exit 1')
    expect(result).toContain('Conversion failed!')
  })

  it('handles empty stderr', () => {
    const result = formatTranscodeError(makeResult({ exitCode: 1, stderr: '' }))
    expect(result).toContain('unknown error')
  })
})
