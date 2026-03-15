import { describe, expect, it, vi } from 'vitest'
import { ffThumbnail } from '../../src/tools/ff-thumbnail.js'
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

describe('ffThumbnail', () => {
  it('builds correct args for single frame at timestamp', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffThumbnail({
      file: '/tmp/movie.mkv',
      output: '/tmp/thumb.jpg',
      timestamp: '00:05:00'
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-ss')
    expect(args).toContain('00:05:00')
    expect(args).toContain('-frames:v')
    expect(args).toContain('1')
    expect(args[args.length - 1]).toBe('/tmp/thumb.jpg')

    vi.restoreAllMocks()
  })

  it('builds correct args for representative mode', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffThumbnail({
      file: '/tmp/movie.mkv',
      output: '/tmp/thumb.jpg',
      mode: 'representative'
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('-vf')
    expect(args).toContain('thumbnail=300')
    expect(args).not.toContain('-ss')

    vi.restoreAllMocks()
  })

  it('builds args without -ss when no timestamp', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await ffThumbnail({
      file: '/tmp/movie.mkv',
      output: '/tmp/thumb.jpg'
    })

    expect(spy.mock.calls[0]![1].args).not.toContain('-ss')

    vi.restoreAllMocks()
  })

  it('returns success message', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await ffThumbnail({
      file: '/tmp/movie.mkv',
      output: '/tmp/thumb.jpg'
    })
    expect(result.content[0].text).toContain('OK: thumbnail')
    expect(result.content[0].text).toContain('thumb.jpg')

    vi.restoreAllMocks()
  })

  it('shows representative label', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await ffThumbnail({
      file: '/tmp/movie.mkv',
      output: '/tmp/thumb.jpg',
      mode: 'representative'
    })
    expect(result.content[0].text).toContain('(representative)')

    vi.restoreAllMocks()
  })

  it('returns error when file is missing', async () => {
    const result = await ffThumbnail({ file: '', output: '/tmp/thumb.jpg' })
    expect(result.content[0].text).toContain('ERROR')
  })

  it('returns error when output is missing', async () => {
    const result = await ffThumbnail({ file: '/tmp/movie.mkv', output: '' })
    expect(result.content[0].text).toContain('ERROR')
  })

  it('returns error on timeout', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ timedOut: true }))

    const result = await ffThumbnail({
      file: '/tmp/movie.mkv',
      output: '/tmp/thumb.jpg'
    })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('timed out')

    vi.restoreAllMocks()
  })

  it('returns error on non-zero exit', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(
      mockResult({ exitCode: 1, stderr: 'No video stream found' })
    )

    const result = await ffThumbnail({
      file: '/tmp/movie.mkv',
      output: '/tmp/thumb.jpg'
    })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('No video stream')

    vi.restoreAllMocks()
  })

  it('output stays under 200 bytes', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await ffThumbnail({
      file: '/tmp/movie.mkv',
      output: '/tmp/thumb.jpg'
    })
    expect(result.content[0].text.length).toBeLessThan(200)

    vi.restoreAllMocks()
  })
})
