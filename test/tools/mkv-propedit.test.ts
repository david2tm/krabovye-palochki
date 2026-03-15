import { describe, expect, it, vi } from 'vitest'
import { mkvPropedit } from '../../src/tools/mkv-propedit.js'
import * as runner from '../../src/lib/runner.js'
import type { RunResult } from '../../src/lib/types.js'

const mockResult = (overrides?: Partial<RunResult>): RunResult => ({
  stdout: 'The file has been modified.',
  stderr: '',
  exitCode: 0,
  signal: null,
  timedOut: false,
  durationMs: 5,
  ...overrides
})

describe('mkvPropedit', () => {
  it('builds correct args for segment edits', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvPropedit({
      file: '/tmp/movie.mkv',
      segment: { title: 'My Movie' }
    })

    const args = spy.mock.calls[0]![1].args
    expect(args[0]).toBe('/tmp/movie.mkv')
    expect(args).toContain('--edit')
    expect(args).toContain('info')
    expect(args).toContain('--set')
    expect(args).toContain('title=My Movie')

    vi.restoreAllMocks()
  })

  it('builds correct args for track edits', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvPropedit({
      file: '/tmp/movie.mkv',
      tracks: [
        { selector: 'a1', set: { language: 'eng', name: 'English', 'flag-default': '1' } },
        { selector: 's1', delete: ['name'] }
      ]
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('track:a1')
    expect(args).toContain('language=eng')
    expect(args).toContain('name=English')
    expect(args).toContain('flag-default=1')
    expect(args).toContain('track:s1')
    expect(args).toContain('--delete')
    expect(args).toContain('name')

    vi.restoreAllMocks()
  })

  it('builds correct args for chapter replacement', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvPropedit({
      file: '/tmp/movie.mkv',
      chapters: '/tmp/chapters.xml'
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('--chapters')
    expect(args).toContain('/tmp/chapters.xml')

    vi.restoreAllMocks()
  })

  it('builds correct args for chapter deletion', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvPropedit({
      file: '/tmp/movie.mkv',
      chapters: ''
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('--chapters')
    expect(args).toContain('')

    vi.restoreAllMocks()
  })

  it('builds correct args for track stats', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvPropedit({
      file: '/tmp/movie.mkv',
      add_track_stats: true
    })

    expect(spy.mock.calls[0]![1].args).toContain('--add-track-statistics-tags')

    vi.restoreAllMocks()
  })

  it('returns formatted confirmation', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await mkvPropedit({
      file: '/tmp/movie.mkv',
      segment: { title: 'Test' },
      tracks: [{ selector: 'a1', set: { language: 'eng' } }]
    })
    const text = result.content[0].text

    expect(text).toContain('OK: movie.mkv')
    expect(text).toContain('in-place')
    expect(text).toContain('Segment: title="Test"')
    expect(text).toContain('Track a1: language=eng')

    vi.restoreAllMocks()
  })

  it('returns error when file is missing', async () => {
    const result = await mkvPropedit({ file: '', segment: { title: 'x' } })
    expect(result.content[0].text).toContain('ERROR')
  })

  it('returns error when no operations', async () => {
    const result = await mkvPropedit({ file: '/tmp/movie.mkv' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('at least one')
  })

  it('returns error on timeout', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ timedOut: true }))

    const result = await mkvPropedit({ file: '/tmp/movie.mkv', segment: { title: 'x' } })
    expect(result.content[0].text).toContain('ERROR')

    vi.restoreAllMocks()
  })

  it('returns error on non-zero exit', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(
      mockResult({ exitCode: 2, stdout: 'Error: No such file' })
    )

    const result = await mkvPropedit({ file: '/tmp/movie.mkv', segment: { title: 'x' } })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('No such file')

    vi.restoreAllMocks()
  })
})
