import { describe, expect, it, vi } from 'vitest'
import { mkvExtract } from '../../src/tools/mkv-extract.js'
import * as runner from '../../src/lib/runner.js'
import type { RunResult } from '../../src/lib/types.js'

const mockResult = (overrides?: Partial<RunResult>): RunResult => ({
  stdout: 'Progress: 100%\n',
  stderr: '',
  exitCode: 0,
  signal: null,
  timedOut: false,
  durationMs: 5000,
  ...overrides
})

describe('mkvExtract', () => {
  it('builds correct args for track extraction', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvExtract({
      file: '/tmp/movie.mkv',
      mode: 'tracks',
      targets: [
        { id: 0, output: '/tmp/video.h265' },
        { id: 1, output: '/tmp/audio.dts' }
      ]
    })

    const args = spy.mock.calls[0]![1].args
    expect(args[0]).toBe('/tmp/movie.mkv')
    expect(args[1]).toBe('tracks')
    expect(args[2]).toBe('0:/tmp/video.h265')
    expect(args[3]).toBe('1:/tmp/audio.dts')

    vi.restoreAllMocks()
  })

  it('builds correct args for chapter extraction', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvExtract({
      file: '/tmp/movie.mkv',
      mode: 'chapters',
      output: '/tmp/chapters.xml'
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('chapters')
    expect(args).toContain('/tmp/chapters.xml')
    expect(args).not.toContain('-s')

    vi.restoreAllMocks()
  })

  it('passes simple flag for chapters', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvExtract({
      file: '/tmp/movie.mkv',
      mode: 'chapters',
      output: '/tmp/chapters.txt',
      simple: true
    })

    expect(spy.mock.calls[0]![1].args).toContain('-s')

    vi.restoreAllMocks()
  })

  it('builds correct args for tag extraction', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvExtract({
      file: '/tmp/movie.mkv',
      mode: 'tags',
      output: '/tmp/tags.xml'
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('tags')
    expect(args).toContain('/tmp/tags.xml')

    vi.restoreAllMocks()
  })

  it('builds correct args for attachment extraction', async () => {
    const spy = vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    await mkvExtract({
      file: '/tmp/movie.mkv',
      mode: 'attachments',
      targets: [{ id: 1, output: '/tmp/font.ttf' }]
    })

    const args = spy.mock.calls[0]![1].args
    expect(args).toContain('attachments')
    expect(args).toContain('1:/tmp/font.ttf')

    vi.restoreAllMocks()
  })

  it('returns success for tracks', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await mkvExtract({
      file: '/tmp/movie.mkv',
      mode: 'tracks',
      targets: [{ id: 0, output: '/tmp/video.h265' }]
    })
    expect(result.content[0].text).toContain('OK: extracted 1 track(s)')

    vi.restoreAllMocks()
  })

  it('returns success for chapters', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult())

    const result = await mkvExtract({
      file: '/tmp/movie.mkv',
      mode: 'chapters',
      output: '/tmp/chapters.xml'
    })
    expect(result.content[0].text).toContain('OK: extracted chapters')

    vi.restoreAllMocks()
  })

  it('returns error when file is missing', async () => {
    const result = await mkvExtract({ file: '', mode: 'chapters', output: '/tmp/out.xml' })
    expect(result.content[0].text).toContain('ERROR')
  })

  it('returns error when tracks mode has no targets', async () => {
    const result = await mkvExtract({ file: '/tmp/movie.mkv', mode: 'tracks' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('targets')
  })

  it('returns error when chapters mode has no output', async () => {
    const result = await mkvExtract({ file: '/tmp/movie.mkv', mode: 'chapters' })
    expect(result.content[0].text).toContain('ERROR')
    expect(result.content[0].text).toContain('output')
  })

  it('returns error on timeout', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(mockResult({ timedOut: true }))

    const result = await mkvExtract({
      file: '/tmp/movie.mkv',
      mode: 'chapters',
      output: '/tmp/chapters.xml'
    })
    expect(result.content[0].text).toContain('ERROR')

    vi.restoreAllMocks()
  })

  it('returns error on non-zero exit', async () => {
    vi.spyOn(runner, 'run').mockResolvedValue(
      mockResult({ exitCode: 2, stdout: 'Error: No such file' })
    )

    const result = await mkvExtract({
      file: '/tmp/movie.mkv',
      mode: 'chapters',
      output: '/tmp/chapters.xml'
    })
    expect(result.content[0].text).toContain('ERROR')

    vi.restoreAllMocks()
  })
})
