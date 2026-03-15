import { describe, expect, it } from 'vitest'
import {
  formatMkvmergeError,
  formatMkvmergeResult,
  parseMkvmergeProgress
} from '../../../src/lib/formatters/mkv-merge.js'
import type { RunResult } from '../../../src/lib/types.js'

const makeResult = (overrides?: Partial<RunResult>): RunResult => ({
  stdout: 'Progress: 100%\n',
  stderr: '',
  exitCode: 0,
  signal: null,
  timedOut: false,
  durationMs: 47_000,
  ...overrides
})

describe('parseMkvmergeProgress', () => {
  it('parses last progress value', () => {
    const stdout = 'Progress: 10%\nProgress: 50%\nProgress: 100%\n'
    expect(parseMkvmergeProgress(stdout)).toBe(100)
  })

  it('returns null for no progress', () => {
    expect(parseMkvmergeProgress('some other output')).toBeNull()
  })
})

describe('formatMkvmergeResult', () => {
  it('formats success', () => {
    const result = formatMkvmergeResult(makeResult(), '/tmp/output.mkv')
    expect(result).toContain('OK: output.mkv')
    expect(result).toContain('47s')
  })
})

describe('formatMkvmergeError', () => {
  it('formats timeout', () => {
    const result = formatMkvmergeError(makeResult({ timedOut: true, durationMs: 1_800_000 }))
    expect(result).toContain('ERROR')
    expect(result).toContain('timed out')
  })

  it('extracts error line from stdout', () => {
    const result = formatMkvmergeError(
      makeResult({
        exitCode: 2,
        stdout: "Progress: 50%\nError: The file 'input.mkv' could not be opened"
      })
    )
    expect(result).toContain('ERROR')
    expect(result).toContain('could not be opened')
  })

  it('handles empty output', () => {
    const result = formatMkvmergeError(makeResult({ exitCode: 2 }))
    expect(result).toContain('ERROR')
  })
})
