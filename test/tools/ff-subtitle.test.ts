import { describe, expect, it, vi } from 'vitest'
import { ffSubtitle } from '../../src/tools/ff-subtitle.js'
import * as runner from '../../src/lib/runner.js'
import type { RunResult } from '../../src/lib/types.js'

const mockResult = (overrides?: Partial<RunResult>): RunResult => ({
  stdout: '',
  stderr: '',
  exitCode: 0,
  signal: null,
  timedOut: false,
  durationMs: 500,
  ...overrides
})

describe('ffSubtitle', () => {
  it('builds correct args for extract', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffSubtitle({
      file: '/tmp/movie.mkv',
      operation: 'extract',
      stream: 1,
      output: '/tmp/subs.srt'
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-map')
    expect(args).toContain('0:s:1')
    expect(args).toContain('-c:s')
    expect(args).toContain('srt')
    expect(args[args.length - 1]).toBe('/tmp/subs.srt')

    vi.restoreAllMocks()
  })

  it('builds correct args for convert', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffSubtitle({
      file: '/tmp/subs.srt',
      operation: 'convert',
      format: 'webvtt',
      output: '/tmp/subs.vtt'
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-c:s')
    expect(args).toContain('webvtt')

    vi.restoreAllMocks()
  })

  it('builds correct args for embed', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffSubtitle({
      file: '/tmp/movie.mkv',
      operation: 'embed',
      subtitle_file: '/tmp/subs.srt',
      output: '/tmp/output.mkv'
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-i')
    expect(args.filter((a) => a === '-i')).toHaveLength(2) // two inputs
    expect(args).toContain('/tmp/subs.srt')
    expect(args).toContain('-c')
    expect(args).toContain('copy')

    vi.restoreAllMocks()
  })

  it('returns success for extract', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await ffSubtitle({
      file: '/tmp/movie.mkv',
      operation: 'extract',
      output: '/tmp/subs.srt'
    })
    expect(result.content[0].text).toContain('OK: extracted sub[0]')
    expect(result.content[0].text).toContain('subs.srt')

    vi.restoreAllMocks()
  })

  it('returns success for convert', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await ffSubtitle({
      file: '/tmp/subs.srt',
      operation: 'convert',
      format: 'webvtt',
      output: '/tmp/subs.vtt'
    })
    expect(result.content[0].text).toContain('OK: converted')

    vi.restoreAllMocks()
  })

  it('returns success for embed', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await ffSubtitle({
      file: '/tmp/movie.mkv',
      operation: 'embed',
      subtitle_file: '/tmp/subs.srt',
      output: '/tmp/output.mkv'
    })
    expect(result.content[0].text).toContain('OK: embedded subtitle')

    vi.restoreAllMocks()
  })

  it('returns error when file is missing', async () => {
    const result = await ffSubtitle({ file: '', operation: 'extract', output: '/tmp/out.srt' })
    expect(result.content[0].text).toContain('ERROR')
  })

  it('returns error when output is missing', async () => {
    const result = await ffSubtitle({ file: '/tmp/in.mkv', operation: 'extract', output: '' })
    expect(result.content[0].text).toContain('ERROR')
  })

  it('returns error when convert has no format', async () => {
    const result = await ffSubtitle({
      file: '/tmp/subs.srt',
      operation: 'convert',
      output: '/tmp/out.vtt'
    })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('format')
  })

  it('returns error when embed has no subtitle_file', async () => {
    const result = await ffSubtitle({
      file: '/tmp/movie.mkv',
      operation: 'embed',
      output: '/tmp/out.mkv'
    })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('subtitle_file')
  })

  it('returns error on timeout', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ timedOut: true }))

    const result = await ffSubtitle({
      file: '/tmp/movie.mkv',
      operation: 'extract',
      output: '/tmp/subs.srt'
    })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('timed out')

    vi.restoreAllMocks()
  })

  it('returns error on non-zero exit', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(
      mockResult({ exitCode: 1, stderr: 'Subtitle codec not supported' })
    )

    const result = await ffSubtitle({
      file: '/tmp/movie.mkv',
      operation: 'extract',
      output: '/tmp/subs.srt'
    })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('Subtitle codec not supported')

    vi.restoreAllMocks()
  })
})
